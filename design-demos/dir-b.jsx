/* 方向二 · 时间刻度
   想法：客户真正关心的不是"月卡"这个东西，是"哪天开始抬不了杆"。
   所以整页就是一把尺子：已买的月份是实心的，没买的是一段虚线，今天在这个尺子上有个记号。
   续费 = 把实心段往后推。深底 + 单一荧光绿，像道闸控制箱上的指示灯。 */

const B = {
  bg: '#0B0F12',
  panel: '#141A1F',
  panel2: '#1A2228',
  fg: '#E9EFEC',
  muted: '#7C8F88',
  dim: '#4A5A55',
  accent: '#3DF2B0',
  amber: '#FFB454',
  line: 'rgba(233,239,236,0.10)',
  mono: '"SF Mono", ui-monospace, Menlo, monospace',
  sans: '-apple-system, "PingFang SC", "Helvetica Neue", sans-serif',
};

const BPARK = { plate: '沪A·7K2D9', site: '张江科学城 · 3号地库 B2', price: 450, paidTo: '2026.12.31', days: 28 };

function QRCodeB({ size = 150, seed = 23 }) {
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

/* 尺子：4 个格，extra 是这次买到的月数（0–3 显示在尺子上） */
function Ruler({ extra = 0, showToday = true, tall = false }) {
  const cols = [
    { label: '12月', on: true, sub: '已缴' },
    { label: '1月', on: extra >= 1, sub: extra >= 1 ? '续' : '待缴' },
    { label: '2月', on: extra >= 2, sub: extra >= 2 ? '续' : '待缴' },
    { label: '3月', on: extra >= 3, sub: extra >= 3 ? '续' : '待缴' },
  ];
  const h = tall ? 14 : 10;
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
        {cols.map((c) => (
          <div key={c.label} style={{ flex: 1 }}>
            <div style={{ fontSize: 10, color: c.on ? B.accent : B.muted, marginBottom: 6, letterSpacing: 0.5, fontFamily: B.mono }}>{c.label}</div>
            <div style={{
              height: h, borderRadius: 2,
              background: c.on ? B.accent : 'transparent',
              border: c.on ? 'none' : '1px dashed ' + B.dim,
              opacity: c.on ? 0.95 : 1,
            }} />
            <div style={{ fontSize: 9, color: c.on ? B.muted : B.dim, marginTop: 6, letterSpacing: 1 }}>{c.sub}</div>
          </div>
        ))}
      </div>
      {showToday && (
        <div style={{ display: 'flex', marginTop: 4 }}>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ width: 1, height: 4, background: B.amber, margin: '0 auto', opacity: 0.8 }} />
            <div style={{ fontSize: 9, color: B.amber, letterSpacing: 1, marginTop: 2 }}>今天</div>
          </div>
          <div style={{ flex: 3 }} />
        </div>
      )}
    </div>
  );
}

const B_BTN = {
  border: 'none', background: B.accent, color: '#062018', fontFamily: B.sans,
  fontSize: 16, fontWeight: 700, letterSpacing: 1, height: 50, padding: '0 28px',
  borderRadius: 25, cursor: 'pointer', boxShadow: '0 0 0 4px rgba(61,242,176,0.12)',
};

function BFoot({ label, price, cta }) {
  return (
    <div style={{ background: B.panel, borderTop: '1px solid ' + B.line, padding: '12px 20px 10px', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 10, color: B.muted, letterSpacing: 2 }}>{label}</div>
        <div style={{ fontFamily: B.mono, fontSize: 20, fontWeight: 700, color: B.fg, marginTop: 2 }}>{price}</div>
      </div>
      <button style={B_BTN}>{cta}</button>
    </div>
  );
}

function B1Status() {
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '18px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 11, letterSpacing: 1.5, color: B.muted }}>{BPARK.site}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 6, height: 6, borderRadius: 3, background: B.accent, boxShadow: '0 0 8px ' + B.accent }} />
          <span style={{ fontSize: 10, color: B.accent, letterSpacing: 1 }}>抬杆中</span>
        </div>
      </div>

      <div style={{ fontFamily: B.mono, fontSize: 26, fontWeight: 700, letterSpacing: 1, marginTop: 14 }}>{BPARK.plate}</div>

      <div style={{ marginTop: 24, display: 'flex', alignItems: 'flex-end', gap: 8 }}>
        <div style={{ fontFamily: B.mono, fontSize: 66, fontWeight: 700, lineHeight: 0.9, color: B.amber, letterSpacing: -2 }}>{BPARK.days}</div>
        <div style={{ paddingBottom: 8 }}>
          <div style={{ fontSize: 13, color: B.muted, letterSpacing: 1 }}>天后</div>
          <div style={{ fontSize: 13, color: B.fg, letterSpacing: 1 }}>抬不动杆</div>
        </div>
      </div>

      <div style={{ marginTop: 26, padding: '16px 16px 14px', background: B.panel, borderRadius: 4, border: '1px solid ' + B.line }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: B.muted, letterSpacing: 1, marginBottom: 12 }}>
          <span>已缴至 {BPARK.paidTo}</span>
          <span>¥450 / 月</span>
        </div>
        <Ruler tall />
      </div>

      <div style={{ marginTop: 16, fontSize: 11, lineHeight: 1.9, color: B.muted }}>
        到期次日 00:00 起，这个车牌在全部园区道闸失效。<br />
        续费后 10 秒内恢复，不用下车登记。
      </div>
    </div>
  );
}

function B2Renew() {
  const [n, setN] = React.useState(3);
  const total = BPARK.price * n;
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '16px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <div style={{ fontSize: 12, color: B.muted, letterSpacing: 1 }}>往后推几个月</div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        {[1, 3, 6].map((m) => {
          const on = n === m;
          return (
            <div key={m} onClick={() => setN(m)} style={{
              flex: 1, textAlign: 'center', padding: '12px 0', cursor: 'pointer',
              background: on ? B.accent : B.panel,
              color: on ? '#062018' : B.muted,
              border: '1px solid ' + (on ? B.accent : B.line),
              borderRadius: 3, fontFamily: B.mono, fontSize: 17, fontWeight: 700,
            }}>{m} 月</div>
          );
        })}
      </div>

      <div style={{ marginTop: 22, padding: '16px 16px 14px', background: B.panel, borderRadius: 4, border: '1px solid ' + B.line }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: B.muted, letterSpacing: 1, marginBottom: 12 }}>
          <span>买完之后</span>
          <span>{n === 1 ? '至 2027.01.31' : n === 3 ? '至 2027.03.31' : '至 2027.06.30'}</span>
        </div>
        <Ruler extra={n === 1 ? 1 : n === 3 ? 3 : 3} tall />
        {n === 6 && <div style={{ fontSize: 10, color: B.dim, marginTop: 8, letterSpacing: 1 }}>尺子只画到 3 月，6 月那三个月看不到头</div>}
      </div>

      <div style={{ marginTop: 22, fontSize: 11, color: B.muted, letterSpacing: 2 }}>怎么付</div>
      <div style={{ marginTop: 8, background: B.panel, borderRadius: 4, border: '1px solid ' + B.line }}>
        {[
          ['微信支付', '直接付', true],
          ['支付宝', '存码 → 支付宝扫', false],
        ].map(([name, hint, on], i) => (
          <div key={name} style={{ display: 'flex', alignItems: 'center', padding: '14px 16px', borderTop: i ? '1px solid ' + B.line : 'none' }}>
            <div style={{ width: 16, height: 16, borderRadius: 8, border: '1.5px solid ' + (on ? B.accent : B.dim), display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
              {on && <div style={{ width: 8, height: 8, borderRadius: 8, background: B.accent }} />}
            </div>
            <div style={{ flex: 1, fontSize: 14, color: on ? B.fg : B.muted }}>{name}</div>
            <div style={{ fontSize: 10, color: B.dim }}>{hint}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function B3Alipay() {
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '14px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <div style={{ fontSize: 13, lineHeight: 1.7, color: B.fg }}>
        微信里唤不起支付宝。
        <span style={{ color: B.muted }}>存下这个码，用支付宝扫相册。</span>
      </div>

      <div style={{ marginTop: 16, background: '#fff', padding: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', borderRadius: 4 }}>
        <QRCodeB />
        <div style={{ marginTop: 8, fontSize: 10, color: '#5B6B66', letterSpacing: 1 }}>3 号地库 · 3 个月</div>
        <div style={{ fontFamily: B.mono, fontSize: 16, fontWeight: 700, color: '#0B0F12', marginTop: 2 }}>¥1350.00</div>
      </div>

      <button style={{ width: '100%', height: 48, marginTop: 12, background: 'transparent', border: '1px solid ' + B.accent, color: B.accent, fontFamily: B.sans, fontSize: 14, fontWeight: 700, letterSpacing: 1, borderRadius: 24, cursor: 'pointer' }}>
        保存二维码
      </button>

      <div style={{ marginTop: 20, display: 'flex', gap: 10 }}>
        {[
          ['1', '长按存图'],
          ['2', '支付宝扫一扫'],
          ['3', '相册选图'],
        ].map(([n, t]) => (
          <div key={n} style={{ flex: 1, borderTop: '1px solid ' + B.line, paddingTop: 8 }}>
            <div style={{ fontFamily: B.mono, fontSize: 10, color: B.accent, letterSpacing: 1 }}>0{n}</div>
            <div style={{ fontSize: 11, color: B.muted, lineHeight: 1.5, marginTop: 3 }}>{t}</div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 18, fontSize: 10, color: B.dim, letterSpacing: 0.5 }}>码 30 分钟有效 · 付完切回微信自动刷新</div>
    </div>
  );
}

function B4Done() {
  return (
    <div style={{ minHeight: '100%', background: B.bg, padding: '20px 20px 20px', boxSizing: 'border-box', fontFamily: B.sans, color: B.fg }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: B.accent, boxShadow: '0 0 10px ' + B.accent }} />
        <span style={{ fontSize: 13, letterSpacing: 1, color: B.accent }}>道闸已放行</span>
      </div>

      <div style={{ marginTop: 16, padding: '16px 16px 14px', background: B.panel, borderRadius: 4, border: '1px solid ' + B.line }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: B.muted, letterSpacing: 1, marginBottom: 12 }}>
          <span>已缴至 2027.03.31</span>
          <span>+3 月</span>
        </div>
        <Ruler extra={3} tall />
      </div>

      <div style={{ fontFamily: B.mono, fontSize: 20, fontWeight: 700, marginTop: 20, letterSpacing: 1 }}>{BPARK.plate}</div>
      <div style={{ fontSize: 11, color: B.muted, marginTop: 4 }}>{BPARK.site}</div>

      <div style={{ marginTop: 18, borderTop: '1px solid ' + B.line }}>
        {[['金额', '¥1350.00'], ['订单号', 'PO20261203001'], ['发票', '可开 · 去「我的」']].map(([k, v]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid ' + B.line }}>
            <span style={{ fontSize: 12, color: B.muted, letterSpacing: 1 }}>{k}</span>
            <span style={{ fontSize: 12, color: B.fg, fontFamily: k === '发票' ? B.sans : B.mono }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BNotice() {
  return (
    <div style={{ fontFamily: B.sans, width: 250 }}>
      <div style={{ fontSize: 10, color: B.muted, marginBottom: 8, letterSpacing: 1.5 }}>客户收到的第一条消息</div>
      <div style={{ background: '#fff', borderRadius: 8, padding: '12px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#9A9A9A' }}>
          <span style={{ width: 14, height: 14, borderRadius: 3, background: '#0B0F12', display: 'inline-block' }} />
          <span>服务通知</span><span>·</span><span>刚刚</span>
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#111', marginTop: 7 }}>泊安停车</div>
        <div style={{ fontSize: 13, color: '#4A4A4A', lineHeight: 1.55, marginTop: 4 }}>
          还剩 <span style={{ fontFamily: B.mono, color: '#B33A2B' }}>28 天</span>，续费后 10 秒内恢复抬杆。
        </div>
        <div style={{ height: 1, background: '#EFEFEF', margin: '10px 0 8px' }} />
        <div style={{ fontSize: 12, color: '#576B95' }}>查看详情</div>
      </div>
    </div>
  );
}

function AppB() {
  return (
    <Showboard
      layout="flow"
      theme={{ bg: '#05080A', fg: '#E9EFEC', muted: '#76908A', accent: '#3DF2B0', font: B.sans }}
      title="抬杆之前"
      kicker="方向二 · 时间刻度"
      lede="客户真正关心的是哪天开始抬不了杆。整页就是一把尺子：实心段是他买过的月份，虚线是还没买的，今天有个琥珀色记号。续费就是把实心段往后推。"
      screens={[
        { label: '还剩 28 天', note: '先给数字，再给尺子，最后才是按钮', main: true,
          node: (
            <WechatFrame page="pages/card/card" home title="" nav="custom" navText="white" background={B.bg}
              footer={<BFoot label="续费" price="¥450 起" cta="往后推" />}>
              <div style={{ height: 84 }} />
              <B1Status />
            </WechatFrame>
          ), via: '' },
        { label: '推几个月', note: '选完尺子先动，价格后动',
          node: (
            <WechatFrame page="pages/renew/renew" title="" nav="custom" navText="white" background={B.bg}
              footer={<BFoot label="合计" price="¥1350" cta="确认支付" />}>
              <div style={{ height: 84 }} />
              <B2Renew />
            </WechatFrame>
          ), via: '点「往后推」' },
        { label: '支付宝付', note: '尺子退场，只剩一张要存下来的码',
          node: (
            <WechatFrame page="pages/alipay/alipay" title="" nav="custom" navText="white" background={B.bg}>
              <div style={{ height: 84 }} />
              <B3Alipay />
            </WechatFrame>
          ), via: '选支付宝' },
        { label: '尺子变长了', note: '成功后回到同一把尺子，只是实心段更长——这是最好的确认',
          node: (
            <WechatFrame page="pages/done/done" title="" nav="custom" navText="white" background={B.bg}
              footer={<BFoot label="订单" price="PO…001" cta="完成" />}>
              <div style={{ height: 84 }} />
              <B4Done />
            </WechatFrame>
          ), via: '付款完成' },
      ]}
      aside={<BNotice />}
      footnote="示例数据：泊安停车 / 沪A·7K2D9 / 张江科学城 · 3号地库 B2"
    />
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<AppB />);
