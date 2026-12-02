/* 方向一 · 月票
   想法：把所有停车月卡想象成一张能攥在手里的纸票。
   票有存根、有编号、有有效期；续费就是再买一张票，把它接在后面。
   颜色只回答一件事：这票是"死的纸"还是"活的"——墨绿是园区、朱红是倒计时。 */

const A = {
  paper: '#F4F0E6',
  card: '#FFFCF4',
  stub: '#F7F2E6',
  ink: '#16211D',
  green: '#1E3A32',
  red: '#B33A2B',
  muted: '#6B6355',
  line: 'rgba(22,33,29,0.16)',
  mono: '"SF Mono", ui-monospace, Menlo, monospace',
  serif: '"Songti SC", "Noto Serif SC", STSong, serif',
  sans: '-apple-system, "PingFang SC", "Helvetica Neue", sans-serif',
};

const PARK = {
  plate: '沪A·7K2D9',
  site: '张江科学城 · 3号地库 B2',
  price: 450,
  paidTo: '2026.12.31',
  days: 28,
};

/* 假的付款码：只是画得像，不是真二维码（占位） */
function QRCode({ size = 158, seed = 11, dark = '#16211D' }) {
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
      <rect x={x * cell} y={y * cell} width={cell * 7} height={cell * 7} fill="none" stroke={dark} strokeWidth={cell} />
      <rect x={(x + 2) * cell} y={(y + 2) * cell} width={cell * 3} height={cell * 3} fill={dark} />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={'0 0 ' + size + ' ' + size} style={{ display: 'block' }}>
      <rect width={size} height={size} fill="#fff" />
      {finder(0, 0)}{finder(N - 7, 0)}{finder(0, N - 7)}
      {dots.map(([x, y]) => (
        <rect key={x + '-' + y} x={x * cell + cell * 0.12} y={y * cell + cell * 0.12}
          width={cell * 0.76} height={cell * 0.76} fill={dark} />
      ))}
    </svg>
  );
}

const A_BTN = {
  border: 'none', background: A.green, color: '#F6F1E4', fontFamily: A.sans,
  fontSize: 16, fontWeight: 600, letterSpacing: 1, padding: '0 30px', height: 50,
  borderRadius: 2, cursor: 'pointer',
};

function AFoot({ label, price, cta }) {
  return (
    <div style={{ background: A.card, borderTop: '1px solid ' + A.line, padding: '12px 20px 10px', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: A.muted, letterSpacing: 1 }}>{label}</div>
        <div style={{ fontFamily: A.mono, fontSize: 19, fontWeight: 700, color: A.ink, marginTop: 2 }}>{price}</div>
      </div>
      <button style={A_BTN}>{cta}</button>
    </div>
  );
}

/* ── 1 状态 ─────────────────────────────────────── */
function A1Status() {
  return (
    <div style={{ minHeight: '100%', background: A.paper, padding: '24px 20px 20px', boxSizing: 'border-box', fontFamily: A.sans }}>
      <div style={{ fontSize: 12, letterSpacing: 2, color: A.muted }}>车位月卡 · 张江科学城</div>
      <div style={{ fontFamily: A.serif, fontSize: 29, fontWeight: 700, color: A.ink, marginTop: 8, letterSpacing: 1 }}>你的月卡</div>

      <div style={{ marginTop: 16, display: 'flex', background: A.card, boxShadow: '0 1px 0 rgba(22,33,29,0.14), 0 12px 26px rgba(22,33,29,0.07)' }}>
        <div style={{ width: 72, background: A.stub, borderRight: '1px dashed ' + A.line, padding: '14px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ writingMode: 'vertical-rl', fontFamily: A.serif, fontSize: 14, letterSpacing: 5, color: A.green }}>车位月卡月票</div>
          <div style={{ fontFamily: A.mono, fontSize: 9, color: A.muted, letterSpacing: 0.5 }}>NO.0612</div>
        </div>
        <div style={{ flex: 1, padding: '14px 16px 16px' }}>
          <div style={{ fontSize: 11, color: A.muted }}>{PARK.site}</div>
          <div style={{ fontFamily: A.mono, fontSize: 25, fontWeight: 700, letterSpacing: 0.5, color: A.ink, marginTop: 5 }}>{PARK.plate}</div>
          <div style={{ height: 1, background: A.line, margin: '13px 0 11px' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <div style={{ fontSize: 11, color: A.muted }}>有效期至</div>
              <div style={{ fontFamily: A.mono, fontSize: 17, color: A.ink, marginTop: 2 }}>{PARK.paidTo}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: A.muted }}>剩余</div>
              <div style={{ fontFamily: A.mono, fontSize: 26, fontWeight: 700, color: A.red, lineHeight: 1.1 }}>
                {PARK.days}<span style={{ fontSize: 12, marginLeft: 2, fontWeight: 400 }}>天</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 20, borderTop: '1px solid ' + A.line }}>
        {[
          ['月租', '¥450 / 月'],
          ['计费', '含税 · 按月顺延'],
          ['道闸', '正常抬杆'],
        ].map(([k, v]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '13px 0', borderBottom: '1px solid ' + A.line }}>
            <span style={{ fontSize: 13, color: A.muted, letterSpacing: 1 }}>{k}</span>
            <span style={{ fontSize: 13, color: A.ink }}>{v}</span>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 18, fontSize: 11, lineHeight: 1.8, color: A.muted }}>
        到期当天零点起道闸不再抬杆。<br />续费后立即生效，不用下车登记。
      </div>
    </div>
  );
}

/* ── 2 选月数 ───────────────────────────────────── */
const A_OPTS = [
  { m: 1, to: '2027.01.31', amt: 450 },
  { m: 3, to: '2027.03.31', amt: 1350 },
  { m: 6, to: '2027.06.30', amt: 2700 },
];

function A2Renew() {
  const [sel, setSel] = React.useState(1);
  return (
    <div style={{ minHeight: '100%', background: A.paper, padding: '16px 20px 20px', boxSizing: 'border-box', fontFamily: A.sans }}>
      <div style={{ fontSize: 13, color: A.muted, marginBottom: 10 }}>买一张新票，接在 {PARK.paidTo} 后面</div>

      {A_OPTS.map((o, i) => {
        const on = i === sel;
        return (
          <div key={o.m} onClick={() => setSel(i)} style={{
            display: 'flex', alignItems: 'center', marginBottom: 10, cursor: 'pointer',
            background: on ? A.card : 'rgba(255,252,244,0.45)',
            border: '1px solid ' + (on ? A.green : A.line),
            borderLeft: '4px solid ' + (on ? A.green : 'transparent'),
            padding: '14px 16px',
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: A.serif, fontSize: 19, fontWeight: 700, color: A.ink }}>{o.m} 个月</div>
              <div style={{ fontFamily: A.mono, fontSize: 11, color: A.muted, marginTop: 3 }}>顺延至 {o.to}</div>
            </div>
            <div style={{ fontFamily: A.mono, fontSize: 20, fontWeight: 700, color: on ? A.red : A.ink }}>¥{o.amt}</div>
          </div>
        );
      })}

      <div style={{ marginTop: 22, fontSize: 13, color: A.muted, letterSpacing: 1 }}>付款方式</div>
      <div style={{ marginTop: 8, border: '1px solid ' + A.line, background: A.card }}>
        {[
          ['微信支付', '直接付', true],
          ['支付宝', '保存二维码去支付宝付', false],
        ].map(([name, hint, on], i) => (
          <div key={name} style={{ display: 'flex', alignItems: 'center', padding: '14px 16px', borderTop: i ? '1px solid ' + A.line : 'none' }}>
            <div style={{ width: 18, height: 18, borderRadius: 9, border: '1.5px solid ' + (on ? A.green : A.line), display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
              {on && <div style={{ width: 9, height: 9, borderRadius: 9, background: A.green }} />}
            </div>
            <div style={{ flex: 1, fontSize: 15, color: A.ink }}>{name}</div>
            <div style={{ fontSize: 11, color: A.muted }}>{hint}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 3 支付宝引导（核心一屏）─────────────────────── */
function A3Alipay() {
  return (
    <div style={{ minHeight: '100%', background: A.paper, padding: '14px 20px 20px', boxSizing: 'border-box', fontFamily: A.sans }}>
      <div style={{ fontSize: 13, lineHeight: 1.75, color: A.ink }}>
        微信里打不开支付宝。<br />
        <span style={{ color: A.muted }}>把这张票的码存下来，再去支付宝扫。</span>
      </div>

      <div style={{ marginTop: 14, background: '#fff', border: '1px solid ' + A.line, padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <QRCode />
        <div style={{ marginTop: 10, fontSize: 11, color: A.muted, letterSpacing: 1 }}>张江科学城 3号地库 · 3 个月</div>
        <div style={{ fontFamily: A.mono, fontSize: 15, fontWeight: 700, color: A.ink, marginTop: 2 }}>¥1350.00</div>
      </div>

      <button style={{ width: '100%', height: 48, marginTop: 12, background: '#fff', border: '1px solid ' + A.green, color: A.green, fontFamily: A.sans, fontSize: 15, fontWeight: 600, letterSpacing: 1, borderRadius: 2, cursor: 'pointer' }}>
        保存二维码到相册
      </button>

      <div style={{ marginTop: 18 }}>
        {[
          ['1', '长按上面的码，选「保存图片」'],
          ['2', '打开支付宝，点「扫一扫」'],
          ['3', '右上角「相册」，选中这张图'],
        ].map(([n, t]) => (
          <div key={n} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ width: 20, height: 20, borderRadius: 10, border: '1px solid ' + A.green, color: A.green, fontFamily: A.mono, fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>{n}</div>
            <div style={{ fontSize: 13, color: A.ink, lineHeight: 1.6 }}>{t}</div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 6, fontSize: 11, color: A.muted, letterSpacing: 0.5 }}>
        这张码 30 分钟内有效 · 付完回微信，状态会自己变
      </div>
    </div>
  );
}

/* ── 4 成功 ─────────────────────────────────────── */
function A4Done() {
  return (
    <div style={{ minHeight: '100%', background: A.paper, padding: '20px 20px 20px', boxSizing: 'border-box', fontFamily: A.sans }}>
      <div style={{ background: A.card, padding: '26px 20px 22px', textAlign: 'center', boxShadow: '0 1px 0 rgba(22,33,29,0.14)' }}>
        <div style={{
          display: 'inline-block', color: A.red, border: '2px solid ' + A.red, borderRadius: 3,
          padding: '10px 16px', transform: 'rotate(-4deg)', fontFamily: A.serif, fontSize: 17,
          fontWeight: 700, letterSpacing: 2,
        }}>已缴至 2027.03.31</div>
        <div style={{ fontFamily: A.mono, fontSize: 21, fontWeight: 700, color: A.ink, marginTop: 18, letterSpacing: 0.5 }}>{PARK.plate}</div>
        <div style={{ fontSize: 12, color: A.muted, marginTop: 4 }}>{PARK.site}</div>
      </div>

      <div style={{ marginTop: 18, borderTop: '1px solid ' + A.line }}>
        {[
          ['道闸', '已生效', A.green],
          ['发票', '可开，去「我的」申请', A.ink],
          ['订单号', 'PO20261203001', A.ink],
        ].map(([k, v, c]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '13px 0', borderBottom: '1px solid ' + A.line }}>
            <span style={{ fontSize: 13, color: A.muted, letterSpacing: 1 }}>{k}</span>
            <span style={{ fontSize: 13, color: c, fontFamily: k === '订单号' ? A.mono : A.sans }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 入口：公众号服务通知 ───────────────────────── */
function ANotice() {
  return (
    <div style={{ fontFamily: A.sans, width: 198 }}>
      <div style={{ fontSize: 11, color: '#8B8377', marginBottom: 8, letterSpacing: 1 }}>客户收到的第一条消息</div>
      <div style={{ background: '#fff', borderRadius: 8, padding: '12px 14px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#9A9A9A' }}>
          <span style={{ width: 14, height: 14, borderRadius: 3, background: A.green, display: 'inline-block' }} />
          <span>服务通知</span><span>·</span><span>刚刚</span>
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#111', marginTop: 7 }}>车位月卡</div>
        <div style={{ fontSize: 13, color: '#4A4A4A', lineHeight: 1.55, marginTop: 4 }}>
          你的月卡将于 <span style={{ fontFamily: A.mono }}>12 月 31 日</span> 到期，续费后道闸不受影响。
        </div>
        <div style={{ height: 1, background: '#EFEFEF', margin: '10px 0 8px' }} />
        <div style={{ fontSize: 12, color: '#576B95' }}>查看详情</div>
      </div>
    </div>
  );
}

/* ── 展示板 ─────────────────────────────────────── */
function AppA() {
  return (
    <Showboard
      layout="hero"
      theme={{ bg: '#E7E1D2', fg: '#16211D', muted: '#6E6455', accent: '#B33A2B', font: A.sans }}
      title="月票"
      kicker="方向一 · 纸质月票"
      lede="把月卡做成一张攥在手里的票：有存根、有编号、有有效期，朱红只用来数剩下的天数。续费是再买一张，接在前一张后面。"
      screens={[
        { label: '收到通知点进来', note: '一张票 + 一句到期威胁，下面才有动作', main: true,
          node: (
            <WechatFrame page="pages/card/card" home title="月卡" navColor={A.paper} background={A.paper}
              footer={<AFoot label="月租" price="¥450" cta="续费月卡" />}>
              <A1Status />
            </WechatFrame>
          ) },
        { label: '选票', note: '三张窄票，选中的那张被抽出来（底色变实）',
          node: (
            <WechatFrame page="pages/renew/renew" title="续费月卡" back navColor={A.paper} background={A.paper}
              footer={<AFoot label="合计" price="¥1350" cta="确认支付" />}>
              <A2Renew />
            </WechatFrame>
          ) },
        { label: '用支付宝付', note: '把票的码存下来，再回支付宝扫——微信里只能这样',
          node: <WechatFrame page="pages/alipay/alipay" title="用支付宝付款" back navColor={A.paper} background={A.paper}><A3Alipay /></WechatFrame> },
        { label: '回到微信看结果', note: '一枚朱红印章，比一句"成功"更像收据',
          node: (
            <WechatFrame page="pages/done/done" title="缴费成功" navColor={A.paper} background={A.paper}
              footer={<AFoot label="订单" price="PO…001" cta="完成" />}>
              <A4Done />
            </WechatFrame>
          ) },
      ]}
      aside={<ANotice />}
      footnote="示例数据：车位月卡 / 沪A·7K2D9 / 张江科学城 · 3号地库 B2"
    />
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<AppA />);
