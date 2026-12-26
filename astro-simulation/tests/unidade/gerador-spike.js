// node tests/spike.js <pasta> : gera o Python de cada chassi x exemplo e confere sintaxe e execução com um hub de mentira
const t = require('./contexto.mjs'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[2] || require('fs').mkdtempSync(require('os').tmpdir() + '/astro-simulation-spike-'); fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(path.join(dir, 'stubs'), { recursive: true });
const stub = {
 'hub.py': `
class _P:
    A=0;B=1;C=2;D=3;E=4;F=5
port=_P()
class _M:
    n=0
    def tilt_angles(self):
        _M.n+=1
        return (_M.n*40 % 1800, 0, 0)
    def reset_yaw(self,a): _M.n=0
motion_sensor=_M()
class _L:
    def set_pixel(self,x,y,i): pass
    def clear(self): pass
light_matrix=_L()
class _S:
    async def beep(self,*a): pass
sound=_S()
`,
 'motor.py': `
_pos={}
def run(p,v,**k): pass
def stop(p,**k): pass
def relative_position(p):
    _pos[p]=_pos.get(p,0)+60
    return _pos[p]
def reset_relative_position(p,v): _pos[p]=0
async def run_for_degrees(p,d,v,**k): pass
`,
 'color_sensor.py': `
import random
def reflection(p): return random.choice([8,90,50])
def color(p): return random.choice([0,6,9,10])
`,
 'distance_sensor.py': `
import random
def distance(p): return random.choice([-1,80,300])
`,
 'device.py': `
import random
def data(p): return tuple(random.randint(0,100) for _ in range(8))
`,
 'runloop.py': `
import asyncio
class Parar(BaseException): pass
n=0
async def sleep_ms(ms):
    global n
    n+=1
    if n>3000: raise Parar()
    await asyncio.sleep(0)
def run(c):
    try: asyncio.run(c)
    except Parar: pass
`,
};
for (const [k, v] of Object.entries(stub)) fs.writeFileSync(path.join(dir, 'stubs', k), v);
let falhas = 0, total = 0;
for (const ch of Object.keys(t.core.CHASSIS)) for (const ex of Object.keys(t.core.EXEMPLOS)) {
  const robo = t.core.CHASSIS[ch].fazer(), prog = t.core.exemplo(ex, robo);
  const py = t.core.gerarSpike(robo, prog), f = path.join(dir, `${ch}_${ex}.py`);
  fs.writeFileSync(f, py); total++;
  const r = cp.spawnSync('python3', ['-W', 'error', '-I', '-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(dir, 'stubs'))}); exec(compile(open(${JSON.stringify(f)}).read(), ${JSON.stringify(f)}, 'exec'))`], { encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0) { falhas++; console.log('FALHOU', ch, ex, (r.stderr || '').split('\n').slice(-4).join(' | ')); }
}
console.log(total + ' combinações, ' + falhas + ' com erro');
