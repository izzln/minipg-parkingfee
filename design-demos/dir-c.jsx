/* 方向三 · 收据
   想法：这件事本质是"我交了多少钱、买了到哪天"。那就照单据的样子做——热敏纸、锯齿边、
   等宽数码、虚线撕口、一枚付讫章。没有仪表盘、没有进度条，只有可核对的账。
   颜色只回答一件事：这单是不是已经结清（朱红只出现在章和未结项上）。 */

const C = {
  bg: '#EDEDE9',
  paper: '#FFFFFF',
  ink: '#131313',
  gray: '#8A8A84',
  faint: '#B8B8B2',
  red: '#D0021B',
  mono: '"SF Mono", ui-monospace, Menlo, monospace',
  sans: '-apple-system, "PingFang SC", "Helvetica Neue", sans-serif',
};

const CPARK = { plate: '沪A·7K2D9', site: '张江科学城 3号地库 B2', price: 450, paidTo: '2026.12.31', days: 28 };

function QRCodeC({ size = 144, seed = 37 }) {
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
      <rect x={x * cell} y={y * cell} width={cell * 7} height={cell * 7} fill="none" stroke="#131313" strokeWidth={cell} />
      <rect x={(x + 2) * cell} y={(y + 2) * cell} width={cell * 3} height={cell * 3} fill="#131313" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={'0 0 ' + size + ' ' + size} style={{ display: 'block' }}>
      <rect width={size} height={size} fill="#fff" />
      {finder(0, 0)}{finder(N - 7, 0)}{finder(0, N - 7)}
      {dots.map(([x, y]) => (
        <rect key={x + '-' + y} x={x * cell + cell * 0.12} y={y * cell + cell * 0.12} width={cell * 0.76} height={cell * 0.76} fill="#131313" />
      ))}
    </svg>
  );
}

/* 撕纸锯齿边 */
function Torn({ flip = false, color = '#FFFFFF' }) {
  const w = 400, h = 8, n = 26, step = w / n;
  let pts = '0,0 ' + w + ',0 ';
  for (let i = n; i >= 0; i--) pts += (i * step).toFixed(1) + ',' + (i % 2 ? h : 0) + ' ';
  return (
    <svg viewBox={'0 0 ' + w + ' ' + h} preserveAspectRatio="none" style={{ display: 'block', width: '100%', height: h, transform: flip ? 'scaleY(-1)' : 'none' }}>
      <polygon points={pts} fill={color} />
    </svg>
  );
}

function Dash({ label }) {
  return (
    <div style={{ position: 'relative', margin: '14px 0', height: 1, borderTop: '1px dashed ' + C.faint }}>
      {label && (
        <span style={{ position: 'absolute', left: '50%', top: -8, transform: 'translateX(-50%)', background: C.paper, padding: '0 8px', fontSize: 9, color: C.faint, letterSpacing: 2 }}>{label}</span>
      )}
    </div>
  );
}

function Row({ k, v, mono = true, accent }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '5px 0' }}>
      <span style={{ fontSize: 12, color: C.gray, letterSpacing: 0.5 }}>{k}</span>
      <span style={{ fontSize: 13, color: accent || C.ink, fontFamily: mono ? C.mono : C.sans, letterSpacing: 0.3 }}>{v}</span>
    </div>
  );
}

const C_BTN = {
  border: '1px solid ' + C.ink, background: C.ink, color: '#fff', fontFamily: C.sans,
  fontSize: 15, fontWeight: 600, letterSpacing: 2, height: 48, padding: '0 26px',
  borderRadius: 0, cursor: 'pointer', flex: 1,
};

function CFoot({ label, price, cta }) {
  return (
    <div style={{ background: C.paper, borderTop: '1px solid ' + C.ink, padding: '12px 18px 10px', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div>
        <div style={{ fontSize: 9, color: C.gray, letterSpacing: 2 }}>{label}</div>
        <div style={{ fontFamily: C.mono, fontSize: 19, fontWeight: 700, color: C.ink, marginTop: 2 }}>{price}</div>
      </div>
      <button style={{ ...C_BTN, flex: 1 }}>{cta}</button>
    </div>
  );
}

function C1Receipt() {
  return (
    <div style={{ minHeight: '100%', background: C.bg, padding: '18px 18px 24px', boxSizing: 'border-box', fontFamily: C.sans }}>
      <div style={{ textAlign: 'center', fontSize: 10, color: C.gray, letterSpacing: 3, marginBottom: 10 }}>车位月卡 · 电子凭据</div>

      <div style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.10))' }}>
        <Torn />
        <div style={{ background: C.paper, padding: '4px 18px 16px' }}>
          <div style={{ textAlign: 'center', fontSize: 15, fontWeight: 700, letterSpacing: 4, color: C.ink }}>月 卡 凭 据</div>
          <div style={{ textAlign: 'center', fontSize: 10, color: C.gray, marginTop: 4, letterSpacing: 1 }}>{CPARK.site}</div>

          <Dash label="2026.12.03 22:41" />

          <Row k="车牌" v={CPARK.plate} />
          <Row k="服务期" v={'2026.12.01 – ' + CPARK.paidTo} />
          <Row k="月租" v="450.00" />
          <Row k="支付方式" v="微信支付" mono={false} />
          <Row k="状态" v={'有效 · 剩 ' + CPARK.days + ' 天'} mono={false} accent={C.red} />

          <Dash />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 11, letterSpacing: 2, color: C.gray }}>合 计</span>
            <span style={{ fontFamily: C.mono, fontSize: 24, fontWeight: 700, color: C.ink }}>¥450.00</span>
          </div>
          <div style={{ fontSize: 10, color: C.faint, marginTop: 3, letterSpacing: 0.5 }}>已含税 · 电子发票可在「我的」申请</div>
        </div>
        <Torn flip />
      </div>

      <div style={{ marginTop: 16, fontSize: 10, color: C.gray, lineHeight: 1.9, letterSpacing: 0.5 }}>
        到期次日 00:00 起此车牌在所有园区道闸失效。<br />
        续费后凭据自动更新，无需换卡。
      </div>
    </div>
  );
}

const C_OPTS = [
  { m: 1, to: '2027.01.31', amt: 450 },
  { m: 3, to: '2027.03.31', amt: 1350 },
  { m: 6, to: '2027.06.30', amt: 2700 },
];

function C2Renew() {
  const [sel, setSel] = React.useState(1);
  return (
    <div style={{ minHeight: '100%', background: C.bg, padding: '16px 18px 20px', boxSizing: 'border-box', fontFamily: C.sans }}>
      <div style={{ textAlign: 'center', fontSize: 10, color: C.gray, letterSpacing: 3, marginBottom: 10 }}>续费单 · 2026.12.03</div>

      <div style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.10))' }}>
        <Torn />
        <div style={{ background: C.paper, padding: '6px 18px 16px' }}>
          <div style={{ fontSize: 11, color: C.gray, letterSpacing: 2, marginBottom: 8 }}>选择续费周期</div>

          {C_OPTS.map((o, i) => {
            const on = i === sel;
            return (
              <div key={o.m} onClick={() => setSel(i)} style={{ display: 'flex', alignItems: 'center', padding: '12px 0', borderTop: i ? '1px dashed ' + C.faint : 'none', cursor: 'pointer' }}>
                <div style={{
                  width: 16, height: 16, border: '1.2px solid ' + (on ? C.ink : C.faint),
                  marginRight: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: on ? C.ink : 'transparent', flexShrink: 0,
                }}>
                  {on && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1.5 5.2L4 7.6 8.6 2.4" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="square" /></svg>}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, color: C.ink, letterSpacing: 1 }}>{o.m} 个月</div>
                  <div style={{ fontFamily: C.mono, fontSize: 10, color: C.gray, marginTop: 2 }}>至 {o.to}</div>
                </div>
                <div style={{ fontFamily: C.mono, fontSize: 15, color: C.ink }}>{o.amt}.00</div>
              </div>
            );
          })}

          <Dash />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 11, letterSpacing: 2, color: C.gray }}>应 付</span>
            <span style={{ fontFamily: C.mono, fontSize: 24, fontWeight: 700, color: C.ink }}>¥{C_OPTS[sel].amt}.00</span>
          </div>

          <Dash />

          <div style={{ fontSize: 11, color: C.gray, letterSpacing: 2, marginBottom: 2 }}>付款方式</div>
          {[
            ['微信支付', '直接付', true],
            ['支付宝', '存码去支付宝扫', false],
          ].map(([name, hint, on]) => (
            <div key={name} style={{ display: 'flex', alignItems: 'center', padding: '10px 0', borderBottom: '1px dashed ' + C.faint }}>
              <div style={{ width: 15, height: 15, borderRadius: 8, border: '1.2px solid ' + (on ? C.ink : C.faint), marginRight: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {on && <div style={{ width: 7, height: 7, borderRadius: 7, background: C.ink }} />}
              </div>
              <div style={{ flex: 1, fontSize: 13, color: C.ink }}>{name}</div>
              <div style={{ fontSize: 10, color: C.gray }}>{hint}</div>
            </div>
          ))}
        </div>
        <Torn flip />
      </div>
    </div>
  );
}

function C3Alipay() {
  return (
    <div style={{ minHeight: '100%', background: C.bg, padding: '14px 18px 20px', boxSizing: 'border-box', fontFamily: C.sans }}>
      <div style={{ textAlign: 'center', fontSize: 10, color: C.gray, letterSpacing: 3, marginBottom: 10 }}>支付宝付款凭证</div>

      <div style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.10))' }}>
        <Torn />
        <div style={{ background: C.paper, padding: '10px 18px 16px', textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: C.ink, lineHeight: 1.7 }}>
            微信里唤不起支付宝
          </div>
          <div style={{ fontSize: 11, color: C.gray, lineHeight: 1.7, marginTop: 2 }}>存下这张码，用支付宝扫相册</div>

          <div style={{ marginTop: 12, border: '1px dashed ' + C.faint, padding: 10, display: 'inline-block' }}>
            <QRCodeC />
          </div>

          <div style={{ fontFamily: C.mono, fontSize: 10, color: C.gray, marginTop: 10, letterSpacing: 0.5 }}>PO20261203001 · 3 个月</div>
          <div style={{ fontFamily: C.mono, fontSize: 20, fontWeight: 700, color: C.ink, marginTop: 2 }}>¥1350.00</div>

          <Dash />

          <div style={{ display: 'flex', gap: 10, textAlign: 'left' }}>
            {[['1', '长按存图'], ['2', '支付宝扫一扫'], ['3', '相册选图']].map(([n, t]) => (
              <div key={n} style={{ flex: 1 }}>
                <div style={{ fontFamily: C.mono, fontSize: 10, color: C.red, letterSpacing: 1 }}>{n}</div>
                <div style={{ fontSize: 10, color: C.gray, lineHeight: 1.5, marginTop: 2 }}>{t}</div>
              </div>
            ))}
          </div>
        </div>
        <Torn flip />
      </div>

      <button style={{ width: '100%', height: 46, marginTop: 14, background: C.paper, border: '1px solid ' + C.ink, color: C.ink, fontFamily: C.sans, fontSize: 14, fontWeight: 600, letterSpacing: 2, borderRadius: 0, cursor: 'pointer' }}>
        保存到相册
      </button>

      <div style={{ marginTop: 12, fontSize: 10, color: C.gray, textAlign: 'center', letterSpacing: 0.5 }}>码 30 分钟有效 · 付完切回微信自动刷新</div>
    </div>
  );
}

function C4Done() {
  return (
    <div style={{ minHeight: '100%', background: C.bg, padding: '18px 18px 24px', boxSizing: 'border-box', fontFamily: C.sans }}>
      <div style={{ textAlign: 'center', fontSize: 10, color: C.gray, letterSpacing: 3, marginBottom: 10 }}>缴费完成</div>

      <div style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.10))', position: 'relative' }}>
        <Torn />
        <div style={{ background: C.paper, padding: '4px 18px 16px' }}>
          <div style={{ textAlign: 'center', fontSize: 14, fontWeight: 700, letterSpacing: 4, color: C.ink }}>付 款 凭 据</div>

          <div style={{ position: 'relative', marginTop: 12 }}>
            <div style={{
              position: 'absolute', right: 2, top: -6, transform: 'rotate(-9deg)',
              border: '2px solid ' + C.red, color: C.red, padding: '4px 10px',
              fontFamily: C.sans, fontSize: 17, fontWeight: 800, letterSpacing: 6, opacity: 0.9,
            }}>付讫</div>

            <Row k="车牌" v={CPARK.plate} />
            <Row k="服务期" v="2026.12.01 – 2027.03.31" />
            <Row k="金额" v="1350.00" />
          </div>

          <Dash />

          <Row k="道闸" v="已生效" mono={false} accent={C.ink} />
          <Row k="发票" v="可开 · 去「我的」" mono={false} />
          <Row k="订单号" v="PO20261203001" />

          <Dash />

          <div style={{ fontSize: 10, color: C.faint, textAlign: 'center', letterSpacing: 1 }}>此凭据与车牌绑定，无需换卡</div>
        </div>
        <Torn flip />
      </div>
    </div>
  );
}

function CNotice() {
  return (
    <div style={{ fontFamily: C.sans, width: 250 }}>
      <div style={{ fontSize: 10, color: C.gray, marginBottom: 8, letterSpacing: 2 }}>客户收到的第一条消息</div>
      <div style={{ background: '#fff', borderRadius: 8, padding: '12px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#9A9A9A' }}>
          <span style={{ width: 14, height: 14, background: C.ink, display: 'inline-block' }} />
          <span>服务通知</span><span>·</span><span>刚刚</span>
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#111', marginTop: 7 }}>车位月卡</div>
        <div style={{ fontSize: 13, color: '#4A4A4A', lineHeight: 1.55, marginTop: 4 }}>
          沪A·7K2D9 月卡 12 月 31 日到期，续费后立即生效。
        </div>
        <div style={{ height: 1, background: '#EFEFEF', margin: '10px 0 8px' }} />
        <div style={{ fontSize: 12, color: '#576B95' }}>查看详情</div>
      </div>
    </div>
  );
}

function AppC() {
  return (
    <Showboard
      layout="closeup"
      theme={{ bg: '#DCDCD6', fg: '#131313', muted: '#6E6E68', accent: '#D0021B', font: C.sans }}
      title="一张收据"
      kicker="方向三 · 缴费单据"
      lede="这件事本质是「我交了多少钱、买到哪天」。照单据做：热敏纸、锯齿边、等宽数码、虚线撕口、一枚付讫章。没有进度条，只有能核对的账。"
      screens={[
        { label: '当前凭据', note: '把月卡印成一张可核对的单子', main: true,
          node: (
            <WechatFrame page="pages/receipt/receipt" home title="月卡" navColor={C.bg} background={C.bg}
              footer={<CFoot label="应 付" price="¥450.00" cta="续 费" />}>
              <C1Receipt />
            </WechatFrame>
          ) },
        { label: '勾选周期', note: '像填一张单子，打钩比拖动更明确',
          node: (
            <WechatFrame page="pages/renew/renew" title="续费" back navColor={C.bg} background={C.bg}
              footer={<CFoot label="应 付" price="¥1350.00" cta="支 付" />}>
              <C2Renew />
            </WechatFrame>
          ) },
        { label: '支付宝付', note: '码被裱在虚线框里，像贴在单子上的票',
          node: <WechatFrame page="pages/alipay/alipay" title="支付宝" back navColor={C.bg} background={C.bg}><C3Alipay /></WechatFrame> },
        { label: '盖章结清', note: '付讫章压住金额，这是最像"结束"的一笔',
          node: (
            <WechatFrame page="pages/done/done" title="完成" navColor={C.bg} background={C.bg}
              footer={<CFoot label="已 付" price="¥1350.00" cta="完 成" />}>
              <C4Done />
            </WechatFrame>
          ) },
      ]}
      closeup={{ label: '撕口与章', note: '锯齿边 8px、虚线 1px、章是双线朱红', node: <C1Receipt />, scale: 1.3 }}
      aside={<CNotice />}
      footnote="示例数据：车位月卡 / 沪A·7K2D9 / 张江科学城 3号地库 B2"
    />
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<AppC />);
