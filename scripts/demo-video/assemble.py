"""Builds the narrated English demo video.

  python3 scripts/demo-video/assemble.py --voice   # 1. speak the narration (needs piper-tts and a voice model)
  node scripts/demo-video/record.mjs               # 2. record the production preview (npm run preview)
  python3 scripts/demo-video/assemble.py           # 3. captions, sound and the final MP4

PIPER_VOICE names the .onnx voice file. The published video uses en_US-ljspeech-high, trained on the
public-domain LJ Speech recordings. Everything runs on this machine. No text is sent to a service.
"""
import json, os, re, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
out = os.environ.get('VIDEO_DIR', 'outputs/video')
os.makedirs(out, exist_ok=True)
kind = os.environ.get('VIDEO_SET', '')
segments = json.load(open(os.path.join(here, (kind + '-' if kind else '') + 'narration.json'), encoding='utf8'))


def seconds(path):
    probe = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]
    return float(subprocess.run(probe, capture_output=True, text=True, check=True).stdout)


if '--voice' in sys.argv:
    voice = os.environ.get('PIPER_VOICE')
    if not voice:
        sys.exit('Set PIPER_VOICE to a Piper .onnx voice file.')
    lengths = {}
    for seg in segments:
        wav = os.path.join(out, seg['id'] + '.wav')
        speak = [sys.executable, '-m', 'piper', '-m', voice, '-f', wav, '--length-scale', '1.04', '--sentence-silence', '0.28']
        subprocess.run(speak, input=seg['spoken'].encode(), check=True, capture_output=True)
        lengths[seg['id']] = round(seconds(wav), 2)
    json.dump(lengths, open(os.path.join(out, 'durations.json'), 'w'), indent=1)
    print('narration', round(sum(lengths.values()), 1), 'seconds')
    sys.exit(0)

marks = json.load(open(os.path.join(out, 'marks.json')))
lengths = json.load(open(os.path.join(out, 'durations.json')))
caption = {seg['id']: seg['caption'] for seg in segments}


def lines(text, limit=78):
    """Caption lines that break at sentence and clause ends."""
    parts, current = [], ''
    for piece in re.split(r'(?<=[.,])\s+', text):
        if current and len(current) + 1 + len(piece) > limit:
            parts.append(current)
            current = piece
        else:
            current = (current + ' ' + piece).strip()
    if current:
        parts.append(current)
    fitted = []
    for part in parts:
        while len(part) > limit:
            cut = part.rfind(' ', 0, limit)
            fitted.append(part[:cut])
            part = part[cut + 1:]
        fitted.append(part)
    return fitted


events = []
for mark in marks['marks']:
    pieces = lines(caption[mark['id']])
    total = sum(len(p) for p in pieces)
    start = mark['at']
    for piece in pieces:
        length = lengths[mark['id']] * len(piece) / total
        events.append((start, start + length, piece))
        start += length


def ass_time(t):
    return '%d:%02d:%05.2f' % (t // 3600, t % 3600 // 60, t % 60)


def srt_time(t):
    whole = int(t)
    return '%02d:%02d:%02d,%03d' % (whole // 3600, whole % 3600 // 60, whole % 60, round((t - whole) * 1000))


head = """[Script Info]
ScriptType: v4.00+
PlayResX: 1600
PlayResY: 900
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter,34,&H00FFFFFF,&H00FFFFFF,&H00101010,&HB4101414,0,0,0,0,100,100,0,0,3,10,0,2,120,120,34,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
with open(os.path.join(out, 'captions.ass'), 'w', encoding='utf8') as f:
    f.write(head + ''.join('Dialogue: 0,%s,%s,Cap,,0,0,0,,%s\n' % (ass_time(a), ass_time(b), p) for a, b, p in events))
with open(os.path.join(out, 'captions.srt'), 'w', encoding='utf8') as f:
    f.write(''.join('%d\n%s --> %s\n%s\n\n' % (i, srt_time(a), srt_time(b), p) for i, (a, b, p) in enumerate(events, 1)))

# Each narration segment starts at the moment its scene began.
inputs, graph = [], []
for i, mark in enumerate(marks['marks']):
    inputs += ['-i', os.path.join(out, mark['id'] + '.wav')]
    graph.append('[%d:a]adelay=%d:all=1[a%d]' % (i, mark['at'] * 1000, i))
count = len(marks['marks'])
graph.append(''.join('[a%d]' % i for i in range(count)) + 'amix=inputs=%d:normalize=0,apad=whole_dur=%.2f[out]' % (count, marks['length']))
quiet = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y']
subprocess.run(quiet + inputs + ['-filter_complex', ';'.join(graph), '-map', '[out]', '-ar', '44100', os.path.join(out, 'narration.wav')], check=True)
video = os.path.join(out, 'TAO-Office-EN.mp4')
subprocess.run(
    quiet
    + ['-f', 'concat', '-safe', '0', '-i', 'frames.txt', '-i', 'narration.wav']
    + ['-vf', 'fps=30,ass=captions.ass,format=yuv420p', '-c:v', 'libx264', '-crf', '22', '-preset', 'slow']
    + ['-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-shortest', 'TAO-Office-EN.mp4'],
    check=True,
    cwd=out,
)
print(video, round(seconds(video), 1), 'seconds', os.path.getsize(video) // 1024, 'KB')
