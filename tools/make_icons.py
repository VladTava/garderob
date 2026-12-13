"""Рисует иконки приложения (вешалка на пудровом фоне) без сторонних библиотек."""
import struct, zlib, math, os

BG = (181, 114, 106)   # пыльная роза
FG = (255, 255, 255)

def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)

def hanger_cov(x, y):
    """Покрытие пикселя (0..1) фигурой вешалки в координатах 0..1."""
    w = 0.045
    d = min(
        seg_dist(x, y, 0.5, 0.42, 0.16, 0.68),   # левое плечо
        seg_dist(x, y, 0.5, 0.42, 0.84, 0.68),   # правое плечо
        seg_dist(x, y, 0.16, 0.68, 0.84, 0.68),  # перекладина
    )
    # крючок: дуга окружности
    cx, cy, r = 0.5, 0.29, 0.085
    ang = math.atan2(y - cy, x - cx)
    if -math.pi * 1.0 <= ang <= math.pi * 0.5:
        d = min(d, abs(math.hypot(x - cx, y - cy) - r))
    d = min(d, seg_dist(x, y, 0.5, 0.375, 0.5, 0.42))
    return max(0.0, min(1.0, (w - d) / 0.012 + 0.5))

def png(size, path):
    rows = []
    for j in range(size):
        row = bytearray([0])
        for i in range(size):
            c = 0.0
            for sy in (0.25, 0.75):
                for sx in (0.25, 0.75):
                    c += hanger_cov((i + sx) / size, (j + sy) / size)
            c /= 4
            row += bytes(round(BG[k] * (1 - c) + FG[k] * c) for k in range(3))
        rows.append(bytes(row))
    raw = zlib.compress(b''.join(rows), 9)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) \
        + chunk(b'IDAT', raw) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)

out = os.path.join(os.path.dirname(__file__), '..', 'icons')
os.makedirs(out, exist_ok=True)
for s, n in [(192, 'icon-192.png'), (512, 'icon-512.png'), (180, 'apple-touch-icon.png')]:
    png(s, os.path.join(out, n))
print('ok')
