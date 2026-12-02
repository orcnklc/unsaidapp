import re, glob, sys
SAFE = set('Math min max abs pow sin cos sqrt floor round ceil hypot get set withTiming withDelay withRepeat withSequence withSpring interpolate runOnJS String Number Boolean easeOut map push filter slice includes forEach Skia drawSky drawCircle drawRect drawLine setColor setAlphaf setShader setStrokeWidth setAntiAlias Paint MakeRadialGradient MakeLinearGradient Color XYWHRect createPicture vec rgba color alpha dot glow streak if return switch for while catch typeof'.split())
pat = re.compile(r"(useAnimatedStyle|useAnimatedProps|useDerivedValue|useAnimatedReaction|onUpdate|onActivate|onDeactivate|onBegin|onFinalize)\s*[:(]\s*")
bad = []
for f in glob.glob('src/**/*.tsx', recursive=True) + glob.glob('src/**/*.ts', recursive=True):
    s = open(f).read()
    for m in pat.finditer(s):
        i = s.find('{', m.end())
        if i < 0 or i - m.end() > 60: continue
        # skip JS-thread gesture callbacks (runOnJS: true) by checking the hook config
        ctx = s[max(0, m.start()-400):m.start()]
        if m.group(1).startswith('on') and 'runOnJS: true' in ctx.split('use')[-1]: continue
        d, j = 0, i
        while j < len(s):
            if s[j] == '{': d += 1
            elif s[j] == '}':
                d -= 1
                if d == 0: break
            j += 1
        body = s[i:j]
        if m.group(1).startswith('on') and "'worklet'" not in body[:40]: continue
        for c in re.finditer(r"(?<![\.\w])([A-Za-z_]\w*)\s*\(", body):
            name = c.group(1)
            if name not in SAFE and not name[0].isupper():
                line = s[:i].count('\n') + 1
                bad.append(f"{f}:{line} {m.group(1)} calls {name}()")
print('\n'.join(sorted(set(bad))) or 'NO SUSPICIOUS CALLS')
