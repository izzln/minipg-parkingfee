/* 方向二 · 时间刻度 —— 定稿版
   客户真正关心的是日历上的某一天，不是"月卡"这个东西。
   所以整页是一把尺子：实心段是买过的月份，虚线是还没买的，今天有一枚琥珀色记号。
   续费 = 把实心段往后推；成功页不是一句"支付成功"，是同一把尺子变长了。
   深底 + 单一荧光绿，像道闸控制箱上的指示灯——但只借用它的秩序，不画控制箱。 */

const B = {
  bg: '#0B0F12',
  panel: '#141A1F',
  panelHi: '#19222A',
  fg: '#E9EFEC',
  muted: '#7C8F88',
  dim: '#46564F',
  accent: '#3DF2B0',
  amber: '#FFB454',
  line: 'rgba(233,239,236,0.10)',
  mono: '"SF Mono", ui-monospace, Menlo, monospace',
  sans: '-apple-system, "PingFang SC", "Helvetica Neue", sans-serif',
  tab: { fontVariantNumeric: 'tabular-nums' },
};

const PARK = { plate: '沪A·7K2D9', site: '张江科学城 · 3号地库 B2', price: 450, paidTo: '2026.12.31', days: 28 };

function QRCode({ size = 150, seed = 23 }) {
  const N = 25, cell = size / N;
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const inFinder = (x, y) => (x < 7 && y < 7) || (x > N - 8 && y < 7) || (x < 7 && y > N - 8);
  const dots = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (inFinder(x, y)) continue;
    if (rnd() > 0.5) dots.push([x, y]);
  }
  const finder = (x, y) => (
    <g key={'f' + x + y}>
      <rect x={x * cell} y={y * cell} width={cell * 7} height={cell * 7} fill="none" stroke="#0B0F12" strokeWidth={cell} />
      <rect x={(x + 2) * cell} y={(y + 2) * cell} width={cell * 3} height={cell * 3} fill="#0B0F12" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={'0 0 ' + size + ' ' + size} style={{ display: 'block' }}>
      <rect width={size} height={size} fill="#fff" />
      {finder(0, 0)}{finder(N - 7, 0)}{finder(0, N - 7)}
      {dots.map(([x, y]) => (
        <rect key={x + '-' + y} x={x * cell + cell * 0.12} y={y * cell + cell * 0.12} width={cell * 0.76} height={cell * 0.76} fill="#0B0F12" />
      ))}
    </svg>
  );
}

/* 尺子：四格，extra = 这次往后推了几个月的月数（0–3 可见） */
function Ruler({ extra = 0, endLabel, today = true }) {
  const cols = [
    { label: '12月', on: true, sub: '已缴' },
    { label: '1月', on: extra >= 1, sub: extra >= 1 ? '续' : '待缴' },
    { label: '2月', on: extra >= 2, sub: extra >= 2 ? '续' : '待缴' },
    { label: '3月', on: extra >= 3, sub: extra >= 3 ? '续' : '待缴' },
  ];
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
        <span style={{ fontSize: 10, color: B.muted, letterSpacing: 1.5 }}>有效期</span>
        <span style={{ ...B.tab, fontFamily: B.mono, fontSize: 11, color: endLabel ? B.accent : B.muted, letterSpacing: 0.5 }}>
          {endLabel || '2026.12.31'}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 5 }}>
        {cols.map((c) => (
          <div key={c.label} style={{ flex: 1 }}>
            <div style={{ height: 12, background: c.on ? B.accent : 'transparent', border: c.on ? 'none' : '1px dashed ' + B.dim, borderRadius: 1, opacity: c.on ? 0.92 : 1 }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
              <span style={{ ...B.tab, fontSize: 10, color: c.on ? B.accent : B.dim, fontFamily: B.mono }}>{c.label}</span>
              <span style={{ fontSize: 9, color: c.on ? B.muted : B.dim }}>{c.sub}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ position: 'relative', height: 14, marginTop: 2 }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 1, background: B.line }} />
        {today && (
          <div style={{ position: 'absolute', left: '6%', top: -1 }}>
            <div style={{ width: 1, height: 5, background: B.amber }} />
            <div style={{ fontSize: 9, color: B.amber, letterSpacing: 1, marginTop: 1, transform: 'translateX(-2px)' }}>今天</div>
          </div>
        )}
      </div>
    </div>
  );
}

function Card({ children, style }) {
  return (
    <div style={{ background: B.panel, border: '1px solid ' + B.line, borderRadius: 6, padding: '16px 16px 14px', ...style }}>
      {children}
    </div>
  );
}

function Ghost({ children, onClick }) {
  return (
    <button onClick={onClick} style={{
      width: '100%', height: 46, marginTop: 12, background: 'transparent',
      border: '1px solid ' + B.accent, color: B.accent, fontFamily: B.sans,
      fontSize: 14, fontWeight: 700, letterSpacing: 1.5, borderRadius: 23, cursor: 'pointer',
    }}>{children}</button>
  );
}

const CTA = {
  border: 'none', background: B.accent, color: '#062018', fontFamily: B.sans,
  fontSize: 16, fontWeight: 700, letterSpacing: 1.5, height: 50, padding: '0 30px',
  borderRadius: 25, cursor: 'pointer',
};

function Foot({ label, price, cta }) {
  return (
    <div style={{ background: B.panel, borderTop: '1px solid ' + B.line, padding: '12px 20px 8px', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div>
        <div style={{ fontSize: 9, color: B.muted, letterSpacing: 2 }}>{label}</div>
        <div style={{ ...B.tab, fontFamily: B.mono, fontSize: 20, fontWeight: 700, color: B.fg, marginTop: 2 }}>{price}</div>
      </div>
      <button style={{ ...CTA, flex: 1 }}>{cta}</button>
    </div>
  );
}

function Dot({ on = true }) {
  return <span style={{ width: 6, height: 6, borderRadius: 3, background: on ? B.accent : B.dim, display: 'inline-block', boxShadow: on ? '0 0 8px ' + B.accent : 'none' }} />;
}

/* ── 1 月卡 ─────────────────────────────────────── */
function S1() {
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '18px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 11, letterSpacing: 1, color: B.muted }}>{PARK.site}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <Dot />
          <span style={{ fontSize: 10, color: B.accent, letterSpacing: 1 }}>有效</span>
        </div>
      </div>

      <div style={{ ...B.tab, fontFamily: B.mono, fontSize: 26, fontWeight: 700, letterSpacing: 1, marginTop: 14 }}>{PARK.plate}</div>

      <div style={{ marginTop: 26, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
        <div style={{ ...B.tab, fontFamily: B.mono, fontSize: 64, fontWeight: 700, lineHeight: 0.86, color: B.amber, letterSpacing: -2 }}>{PARK.days}</div>
        <div style={{ paddingBottom: 6 }}>
          <div style={{ fontSize: 13, letterSpacing: 1 }}>天后到期</div>
          <div style={{ fontSize: 12, color: B.muted, marginTop: 2 }}>车位保留到 {PARK.paidTo}</div>
        </div>
      </div>

      <Card style={{ marginTop: 24 }}>
        <Ruler />
      </Card>

      <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', fontSize: 12, color: B.muted }}>
        <span>月租 <span style={{ ...B.tab, fontFamily: B.mono, color: B.fg }}>¥450</span></span>
        <span>按月顺延 · 含税</span>
      </div>

      <div style={{ marginTop: 22, fontSize: 11, lineHeight: 1.9, color: B.dim }}>
        到期后这个车位不再为你保留，会被放回车位池。<br />
        续费即时生效，不用去物业登记。
      </div>
    </div>
  );
}

/* ── 2 续费 ─────────────────────────────────────── */
const OPTS = [
  { m: 1, to: '2027.01.31', amt: 450, extra: 1 },
  { m: 3, to: '2027.03.31', amt: 1350, extra: 3 },
  { m: 6, to: '2027.06.30', amt: 2700, extra: 3 },
];

function S2() {
  const [n, setN] = React.useState(3);
  const o = OPTS[OPTS.findIndex((x) => x.m === n)];
  const [pay, setPay] = React.useState(0);
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '16px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <div style={{ fontSize: 12, color: B.muted, letterSpacing: 1 }}>往后推几个月</div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        {OPTS.map((x) => {
          const on = n === x.m;
          return (
            <div key={x.m} onClick={() => setN(x.m)} style={{
              flex: 1, textAlign: 'center', padding: '12px 0', cursor: 'pointer',
              background: on ? B.accent : 'transparent',
              color: on ? '#062018' : B.muted,
              border: '1px solid ' + (on ? B.accent : B.line),
              borderRadius: 3, ...B.tab, fontFamily: B.mono, fontSize: 17, fontWeight: 700,
            }}>{x.m} 月</div>
          );
        })}
      </div>

      <Card style={{ marginTop: 20 }}>
        <Ruler extra={o.extra} endLabel={'至 ' + o.to} />
        {n === 6 && <div style={{ fontSize: 10, color: B.dim, marginTop: 8, letterSpacing: 0.5 }}>尺子只画得下 4 格，6 月是它的上限</div>}
      </Card>

      <div style={{ marginTop: 22, fontSize: 11, color: B.muted, letterSpacing: 2 }}>怎么付</div>
      <div style={{ marginTop: 8, background: B.panel, border: '1px solid ' + B.line, borderRadius: 6 }}>
        {[
          ['微信支付', '直接付'],
          ['支付宝', '存码 → 支付宝扫相册'],
        ].map(([name, hint], i) => {
          const on = pay === i;
          return (
            <div key={name} onClick={() => setPay(i)} style={{ display: 'flex', alignItems: 'center', padding: '14px 16px', borderTop: i ? '1px solid ' + B.line : 'none', cursor: 'pointer' }}>
              <div style={{ width: 16, height: 16, borderRadius: 8, border: '1.5px solid ' + (on ? B.accent : B.dim), display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0 }}>
                {on && <div style={{ width: 8, height: 8, borderRadius: 8, background: B.accent }} />}
              </div>
              <div style={{ flex: 1, fontSize: 14, color: on ? B.fg : B.muted }}>{name}</div>
              <div style={{ fontSize: 10, color: B.dim }}>{hint}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── 3 支付宝引导 ───────────────────────────────── */
function S3() {
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '16px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <div style={{ fontSize: 13, lineHeight: 1.7 }}>
        微信里唤不起支付宝。
        <span style={{ color: B.muted }}>把这个码存下来，用支付宝扫相册。</span>
      </div>

      <div style={{ marginTop: 16, background: '#fff', padding: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', borderRadius: 4 }}>
        <QRCode />
        <div style={{ fontSize: 10, color: '#5B6B66', letterSpacing: 1, marginTop: 8 }}>3 号地库 · 3 个月</div>
        <div style={{ fontFamily: B.mono, fontSize: 16, fontWeight: 700, color: '#0B0F12', marginTop: 1 }}>¥1350.00</div>
      </div>

      <Ghost>保存二维码到相册</Ghost>

      <div style={{ marginTop: 22, display: 'flex', gap: 12 }}>
        {[
          ['1', '长按上面那张码', '选「保存图片」'],
          ['2', '打开支付宝', '点「扫一扫」'],
          ['3', '点右上角相册', '选中这张图'],
        ].map(([n, t, s]) => (
          <div key={n} style={{ flex: 1, borderTop: '1px solid ' + B.line, paddingTop: 8 }}>
            <div style={{ fontFamily: B.mono, fontSize: 10, color: B.accent, letterSpacing: 1 }}>0{n}</div>
            <div style={{ fontSize: 11, color: B.fg, lineHeight: 1.6, marginTop: 3 }}>{t}</div>
            <div style={{ fontSize: 10, color: B.muted, lineHeight: 1.6 }}>{s}</div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 20, fontSize: 10, color: B.dim, letterSpacing: 0.5, lineHeight: 1.8 }}>
        这张码 30 分钟内有效，过期回来点一下就能换新码。<br />
        付完切回微信，这一页会自己变成新的日期。
      </div>
    </div>
  );
}

/* ── 4 成功 ─────────────────────────────────────── */
function S4() {
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '20px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <Dot />
        <span style={{ fontSize: 13, letterSpacing: 1, color: B.accent }}>月卡已续上</span>
      </div>

      <Card style={{ marginTop: 16 }}>
        <Ruler extra={3} endLabel="至 2027.03.31" today={false} />
      </Card>

      <div style={{ ...B.tab, fontFamily: B.mono, fontSize: 22, fontWeight: 700, marginTop: 20, letterSpacing: 1 }}>{PARK.plate}</div>
      <div style={{ fontSize: 11, color: B.muted, marginTop: 4 }}>{PARK.site}</div>

      <div style={{ marginTop: 18, borderTop: '1px solid ' + B.line }}>
        {[
          ['金额', '¥1350.00'],
          ['订单号', 'PO20261203001'],
          ['发票', '可开 · 去「我的」'],
        ].map(([k, v]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid ' + B.line }}>
            <span style={{ fontSize: 12, color: B.muted, letterSpacing: 1 }}>{k}</span>
            <span style={{ fontSize: 12, color: B.fg, fontFamily: k === '发票' ? B.sans : B.mono, ...B.tab }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 5 我的车牌 ─────────────────────────────────── */
function S5() {
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '16px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      {[
        { plate: PARK.plate, site: PARK.site, tag: '主车', on: true },
        { plate: '沪B·22F19', site: '张江科学城 · 2号地库 B1', tag: '未开通', on: false },
      ].map((c, i) => (
        <div key={c.plate} style={{ background: B.panel, border: '1px solid ' + B.line, borderRadius: 6, padding: 16, marginBottom: 10, opacity: c.on ? 1 : 0.72 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ ...B.tab, fontFamily: B.mono, fontSize: 20, fontWeight: 700, letterSpacing: 1 }}>{c.plate}</div>
            <div style={{ fontSize: 10, color: c.on ? B.accent : B.dim, border: '1px solid ' + (c.on ? 'rgba(61,242,176,0.35)' : B.line), borderRadius: 10, padding: '2px 7px', letterSpacing: 1 }}>{c.tag}</div>
          </div>
          <div style={{ fontSize: 11, color: B.muted, marginTop: 6 }}>{c.site}</div>
          {c.on && <div style={{ fontSize: 10, color: B.dim, marginTop: 10 }}>绑定于 2026.03.14 · 到期 2026.12.31</div>}
        </div>
      ))}

      <Ghost>＋ 添加车牌（拍照识别）</Ghost>

      <div style={{ marginTop: 20, fontSize: 10, lineHeight: 1.9, color: B.dim }}>
        一个车牌同一时间只能绑一个车位。<br />
        换车牌要提交行驶证，审核 1 个工作日，防止串卡。
      </div>
    </div>
  );
}

/* ── 6 开票 ─────────────────────────────────────── */
function S6() {
  const [type, setType] = React.useState(0);
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '16px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <Card>
        <div style={{ fontSize: 10, color: B.muted, letterSpacing: 1.5 }}>可开票金额</div>
        <div style={{ ...B.tab, fontFamily: B.mono, fontSize: 30, fontWeight: 700, color: B.fg, marginTop: 6 }}>¥1350.00</div>
        <div style={{ fontSize: 10, color: B.dim, marginTop: 4 }}>2027.01 – 2027.03 · 3 笔订单</div>
      </Card>

      <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
        {['个人', '单位'].map((t, i) => (
          <div key={t} onClick={() => setType(i)} style={{
            flex: 1, textAlign: 'center', padding: '9px 0', cursor: 'pointer', fontSize: 13,
            background: type === i ? B.panelHi : 'transparent',
            color: type === i ? B.fg : B.muted,
            border: '1px solid ' + (type === i ? 'rgba(61,242,176,0.4)' : B.line), borderRadius: 4,
          }}>{t}</div>
        ))}
      </div>

      <div style={{ marginTop: 12, background: B.panel, border: '1px solid ' + B.line, borderRadius: 6, padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 13 }}>{type === 0 ? '张明' : '上海岸线科技有限公司'}</div>
          <div style={{ fontSize: 10, color: B.accent }}>默认</div>
        </div>
        <div style={{ fontFamily: B.mono, fontSize: 11, color: B.muted, marginTop: 4 }}>
          {type === 0 ? '个人抬头 · 无需税号' : '91310115MA1K2X7D9Q'}
        </div>
        <div style={{ height: 1, background: B.line, margin: '12px 0' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 11, color: B.muted }}>接收方式</span>
          <span style={{ fontSize: 11, color: B.fg }}>微信卡包</span>
        </div>
      </div>

      <Ghost>{type === 0 ? '改抬头' : '换抬头 / 改税号'}</Ghost>

      <div style={{ marginTop: 22, fontSize: 11, color: B.muted, letterSpacing: 2 }}>开票记录</div>
      <div style={{ marginTop: 4 }}>
        {[
          ['2026.11.02', '¥450.00', '已开 · 微信卡包'],
          ['2026.10.03', '¥450.00', '已开 · 微信卡包'],
          ['2026.09.01', '¥450.00', '已开 · 邮箱'],
        ].map(([d, a, s]) => (
          <div key={d} style={{ display: 'flex', alignItems: 'baseline', padding: '10px 0', borderBottom: '1px solid ' + B.line }}>
            <span style={{ ...B.tab, fontFamily: B.mono, fontSize: 11, color: B.muted, width: 78 }}>{d}</span>
            <span style={{ ...B.tab, fontFamily: B.mono, fontSize: 12, color: B.fg, width: 72 }}>{a}</span>
            <span style={{ fontSize: 10, color: B.dim, flex: 1, textAlign: 'right' }}>{s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Notice() {
  return (
    <div style={{ fontFamily: B.sans, width: 248 }}>
      <div style={{ fontSize: 10, color: B.muted, marginBottom: 8, letterSpacing: 1.5 }}>客户收到的第一条消息</div>
      <div style={{ background: '#fff', borderRadius: 8, padding: '12px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#9A9A9A' }}>
          <span style={{ width: 14, height: 14, borderRadius: 3, background: '#0B0F12', display: 'inline-block' }} />
          <span>服务通知</span><span>·</span><span>刚刚</span>
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#111', marginTop: 7 }}>车位月卡</div>
        <div style={{ fontSize: 13, color: '#4A4A4A', lineHeight: 1.55, marginTop: 4 }}>
          沪A·7K2D9 的车位 <span style={{ fontFamily: B.mono, color: '#B33A2B' }}>12 月 31 日</span> 到期，续费后继续保留。
        </div>
        <div style={{ height: 1, background: '#EFEFEF', margin: '10px 0 8px' }} />
        <div style={{ fontSize: 12, color: '#576B95' }}>查看详情</div>
      </div>
    </div>
  );
}

function App() {
  return (
    <Showboard
      layout="flow"
      theme={{ bg: '#05080A', fg: '#E9EFEC', muted: '#76908A', accent: '#3DF2B0', font: B.sans }}
      title="时间刻度"
      kicker="方向二 · 定稿"
      lede="客户在意的是日历上的某一天，不是「月卡」这个物件。整页是一把尺子：实心段是买过的月份，虚线是还没买的。续费就是把实心段往后推，成功页不是「支付成功」，是同一把尺子变长了。"
      screens={[
        { label: '还剩 28 天', note: '先给数字，再给尺子，按钮在下面', main: true,
          node: (
            <WechatFrame page="pages/card/card" home title="月卡" navColor={B.bg} navText="white" background={B.bg}
              footer={<Foot label="续费 1 个月起" price="¥450" cta="续 费" />}>
              <S1 />
            </WechatFrame>
          ) },
        { label: '推几个月', note: '选完尺子先动，价格后动', via: '点「续费」',
          node: (
            <WechatFrame page="pages/renew/renew" title="续费" back navColor={B.bg} navText="white" background={B.bg}
              footer={<Foot label="合计" price="¥1350" cta="去支付" />}>
              <S2 />
            </WechatFrame>
          ) },
        { label: '支付宝付', note: '尺子退场，只剩一张要存下来的码', via: '选支付宝',
          node: (
            <WechatFrame page="pages/alipay/alipay" title="支付宝付款" back navColor={B.bg} navText="white" background={B.bg}>
              <S3 />
            </WechatFrame>
          ) },
        { label: '尺子变长了', note: '同一把尺子、同一屏位置，只是实心段更长', via: '付款完成',
          node: (
            <WechatFrame page="pages/done/done" title="已续费" navColor={B.bg} navText="white" background={B.bg}
              footer={<Foot label="订单" price="PO…001" cta="完 成" />}>
              <S4 />
            </WechatFrame>
          ) },
        { label: '我的车牌', note: '多车、主车、换车牌要审核', via: '底部「我的」',
          node: (
            <WechatFrame page="pages/cars/cars" title="我的车牌" back navColor={B.bg} navText="white" background={B.bg}>
              <S5 />
            </WechatFrame>
          ) },
        { label: '开票', note: '抬头记住一次，以后一键开', via: '底部「我的」',
          node: (
            <WechatFrame page="pages/invoice/invoice" title="电子发票" back navColor={B.bg} navText="white" background={B.bg}
              footer={<Foot label="可开" price="¥1350.00" cta="开 票" />}>
              <S6 />
            </WechatFrame>
          ) },
      ]}
      aside={<Notice />}
      footnote="示例数据：车位月卡 / 沪A·7K2D9 / 张江科学城 · 3号地库 B2"
    />
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
