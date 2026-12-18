import { useState, useRef, useEffect } from "react";

// ---- Paleta estilo WhatsApp (cores via inline style; Tailwind só p/ layout) ----
const C = {
  headerBg: "#075E54",
  headerText: "#FFFFFF",
  chatBg: "#EFEAE2",
  sent: "#DCF8C6",
  received: "#FFFFFF",
  text: "#111B21",
  sub: "#667781",
  green: "#25D366",
  blue: "#34B7F1",
  inputBg: "#F0F2F5",
};

const BOT = { tagline: "nunca esquece nada" };

// Temas de cor (brand) e mascotes — editáveis nas configurações
const THEMES = [
  { id: "verde", label: "Verde", color: "#075E54" },
  { id: "azul", label: "Azul", color: "#1D6FB8" },
  { id: "roxo", label: "Roxo", color: "#6C4AB6" },
  { id: "rosa", label: "Rosa", color: "#C2456E" },
  { id: "laranja", label: "Laranja", color: "#D2691E" },
  { id: "petroleo", label: "Petróleo", color: "#0E7C7B" },
];
const MASCOTS = ["🐘", "🦉", "🦫", "🦦", "🐱", "🐶", "🐰", "🦊", "🐨", "🐼", "🐸", "🐹"];

// ---- Helpers de data ----
const todayISO = () => new Date().toISOString().slice(0, 10);

function dateLabel(iso) {
  if (!iso) return null;
  const d = new Date(iso + "T00:00:00");
  const now = new Date(todayISO() + "T00:00:00");
  const diff = Math.round((d - now) / 86400000);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Amanhã";
  if (diff === -1) return "Ontem";
  const dias = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dias[d.getDay()]}, ${dd}/${mm}`;
}

function nowHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

let _id = 0;
const uid = () => `i${++_id}`;

export default function App() {
  const [tab, setTab] = useState("chat");
  const [appName, setAppName] = useState("Agendyx");
  const [mascot, setMascot] = useState("🐘");
  const [brand, setBrand] = useState("#075E54");
  const [showSettings, setShowSettings] = useState(false);
  const [split, setSplit] = useState([
    { label: "Contas de casa", pct: 50 },
    { label: "Meu salário", pct: 30 },
    { label: "Reserva", pct: 20 },
  ]);
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selDay, setSelDay] = useState(todayISO());
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [messages, setMessages] = useState([
    {
      from: "bot",
      time: nowHM(),
      text:
        "Oi! 👋 É só me mandar as coisas no chat que eu organizo pra você:\n\n📅 *compromissos* (com dia/hora) vão pro Calendário\n✅ *tarefas* a fazer vão pra Agenda\n📝 *anotações* soltas (senha, ideia, recado) vão pras Notas\n💰 *dinheiro* que rodou ou gastou vai pro Financeiro\n\nEx: “amanhã dentista 15h”, “comprar ração”, “fiz 120 na 99”, “gastei 50 de gasolina”.\n\nDá pra mudar meu nome, minha carinha e a cor lá na engrenagem ⚙️ em cima.",
    },
  ]);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    const userMsg = { from: "me", time: nowHM(), text };
    const history = [...messages, userMsg];
    setMessages(history);
    setLoading(true);

    try {
      const recent = history
        .slice(-6)
        .map((m) => `${m.from === "me" ? "Usuário" : "Memo"}: ${m.text}`)
        .join("\n");

      const itemsCtx = items
        .filter((i) => !i.done)
        .map((i) => `- ${i.title}${i.date ? ` (${i.date}${i.time ? " " + i.time : ""})` : ""}`)
        .join("\n") || "(nenhum ainda)";

      const sys = `Você é o "Memo", um assistente de organização pessoal em português do Brasil, com tom de conversa de WhatsApp: curto, simpático, informal, pode usar 1 emoji.
Hoje é ${todayISO()}.
O usuário é entregador/motorista de app (trabalha em 99, Ketta e iFood).
Sua função: ler a ÚLTIMA mensagem do usuário e classificar o que ele falou em quatro tipos:
- "task" = algo a fazer, uma ação, sem horário marcado (ex: comprar ração, pagar conta).
- "event" = compromisso com data e/ou horário (ex: dentista, reunião, aniversário).
- "note" = uma anotação/informação pra guardar, que NÃO é ação nem tem data (ex: senha do wifi, ideia de presente, tamanho de roupa do alguém, recado, lembrete solto).
- "finance" = um lançamento de dinheiro: algo que ele GANHOU rodando, ou GASTOU no trabalho.
  Ex ganho: "fiz 120 na 99", "80 no ifood hoje", "ganhei 45 na ketta". Ex gasto: "gastei 50 de gasolina", "paguei 30 de almoço", "70 na manutenção".
Na dúvida entre task e note: se dá pra "marcar como feito", é task; se é só uma informação pra lembrar, é note.

Regras do "finance":
- "fin": "in" pra ganho, "out" pra gasto.
- GANHO: "amount" é o que ELE GANHA (a taxa/corrida dele), NUNCA o valor do pedido. Se ele disser "fiz 120 na 99", amount=120 (já é o ganho dele).
  - "platform": "99", "Ketta", "iFood" ou "Outros".
- GASTO comum: "amount" = valor gasto. "platform" = "Manutenção", "Alimentação" ou "Outros".
- ABASTECIMENTO (combustível): use "platform": "Combustível". Se ele disser litros e preço ("30 litros a 5,80"), preencha "litros" e "precoLitro" e calcule "amount" (litros*preço). Se ele disser só um total ("abasteci 50"), amount=50 e litros/precoLitro ficam null. "km" só se ele falar a quilometragem.
- Números com ponto decimal ("45,50" -> 45.5).
- "date": a data do lançamento (use hoje se ele não disser outra).
- NÃO calcule lucro nem divisão por porcentagem no reply — o app faz isso sozinho. Só confirme o que salvou.

Resolva datas relativas ("amanhã", "sexta", "dia 10") em relação a hoje. Se a data já passou neste mês, assuma a próxima ocorrência.

Itens já salvos do usuário:
${itemsCtx}

Responda APENAS com um JSON válido, sem markdown, sem crases, neste formato exato:
{
  "reply": "resposta curta e natural confirmando o que você salvou (pra dinheiro, confirme o valor, ex: 'Registrei R$120 da 99 ✅')",
  "add": [
    { "type": "task" | "event" | "note", "title": "texto curto", "date": "YYYY-MM-DD" ou null, "time": "HH:MM" ou null },
    { "type": "finance", "fin": "in", "amount": 120, "platform": "99", "date": "YYYY-MM-DD" },
    { "type": "finance", "fin": "out", "amount": 174, "platform": "Combustível", "litros": 30, "precoLitro": 5.80, "km": null, "date": "YYYY-MM-DD" }
  ],
  "complete": [ "trecho do título de um item já salvo que o usuário disse que concluiu/cancelou" ]
}
Cada item do "add" usa SÓ os campos do seu tipo. Para "note", date e time são sempre null.
Se a mensagem for só papo e não tiver nada pra guardar, devolva "add" e "complete" vazios e só responda no "reply".`;

      // Chama a rota local do Vite (vite.config.js), que fala com o Claude no servidor.
      const res = await fetch("/api/organizar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: sys,
          content: `Conversa recente:\n${recent}\n\nÚltima mensagem do usuário: "${text}"`,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      const raw = data.text.replace(/```json|```/g, "").trim();

      const parsed = JSON.parse(raw);
      let coach = "";

      // aplica completes (match por trecho do título, case-insensitive)
      if (Array.isArray(parsed.complete) && parsed.complete.length) {
        setItems((prev) =>
          prev.map((it) => {
            const hit = parsed.complete.some(
              (frag) => frag && it.title.toLowerCase().includes(String(frag).toLowerCase())
            );
            return hit ? { ...it, done: true } : it;
          })
        );
      }

      // aplica adds
      if (Array.isArray(parsed.add) && parsed.add.length) {
        const novos = parsed.add
          .map((a) => {
            const type = ["event", "note", "finance"].includes(a.type) ? a.type : "task";
            if (type === "finance") {
              const num = (v) => {
                const n = Number(String(v).replace(",", "."));
                return isFinite(n) ? n : null;
              };
              const isOut = a.fin === "out";
              const litros = num(a.litros);
              const precoLitro = num(a.precoLitro);
              let amount = num(a.amount) || 0;
              if (!amount && litros && precoLitro) amount = litros * precoLitro;
              const platform = a.platform || "Outros";
              const forma = a.forma === "dinheiro" ? "dinheiro" : "app";
              return {
                id: uid(),
                type: "finance",
                fin: isOut ? "out" : "in",
                amount,
                platform,
                forma: isOut ? null : forma,
                recebido: isOut ? null : forma === "dinheiro",
                repasse: 0,
                litros: litros || null,
                precoLitro: precoLitro || null,
                km: num(a.km),
                date: a.date || todayISO(),
                title: `${platform} ${amount}`,
                done: false,
              };
            }
            return {
              id: uid(),
              type,
              title: a.title,
              date: type === "note" ? null : a.date || null,
              time: type === "note" ? null : a.time || null,
              done: false,
            };
          })
          .filter((x) => x.type !== "finance" || x.amount > 0);
        setItems((prev) => [...prev, ...novos]);

        // coach: sugestão de divisão do lucro do dia
        if (novos.some((n) => n.type === "finance")) {
          const finHoje = [...items, ...novos].filter((i) => i.type === "finance" && i.date === todayISO());
          const gHoje = finHoje.filter((i) => i.fin === "in").reduce((s, i) => s + i.amount, 0);
          const eHoje = finHoje.filter((i) => i.fin === "out").reduce((s, i) => s + i.amount, 0);
          const lucro = gHoje - eHoje;
          if (lucro > 0) {
            const linhas = split
              .filter((b) => b.pct > 0)
              .map((b) => `• ${b.label}: ${brl((lucro * b.pct) / 100)}`)
              .join("\n");
            coach = `\n\n💡 *Lucro de hoje: ${brl(lucro)}*\nSugestão de divisão:\n${linhas}`;
          }
        }
      }

      setMessages((prev) => [
        ...prev,
        { from: "bot", time: nowHM(), text: (parsed.reply || "Anotado! 👍") + coach },
      ]);
    } catch (e) {
      console.error(e);
      setMessages((prev) => [
        ...prev,
        {
          from: "bot",
          time: nowHM(),
          text: "Eita, me embolei aqui 😅 manda de novo?",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const toggleDone = (id) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
  const remove = (id) => setItems((prev) => prev.filter((i) => i.id !== id));
  const addNote = (txt) => {
    const t = txt.trim();
    if (!t) return;
    setItems((prev) => [...prev, { id: uid(), type: "note", title: t, date: null, time: null, done: false }]);
  };
  const editItem = (id, txt) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, title: txt } : i)));
  const addFinance = (entry) => {
    if (!entry || !(entry.amount > 0)) return;
    setItems((prev) => [
      ...prev,
      { id: uid(), type: "finance", date: todayISO(), repasse: 0, done: false, title: `${entry.platform || ""} ${entry.amount}`, ...entry },
    ]);
  };

  // ---- Agrupamento da Agenda (só tarefas e compromissos; notas e finanças têm aba própria) ----
  const agendaItems = items.filter((i) => i.type === "task" || i.type === "event");
  const ativos = agendaItems.filter((i) => !i.done);
  const dated = ativos.filter((i) => i.date).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  const undated = ativos.filter((i) => !i.date);
  const done = agendaItems.filter((i) => i.done);
  const notas = items.filter((i) => i.type === "note");
  const finances = items.filter((i) => i.type === "finance");

  const groups = {};
  for (const it of dated) {
    const k = dateLabel(it.date);
    (groups[k] = groups[k] || []).push(it);
  }

  function renderText(t) {
    // *negrito* simples estilo whatsapp
    return t.split(/(\*[^*]+\*)/g).map((part, i) =>
      part.startsWith("*") && part.endsWith("*") ? (
        <strong key={i}>{part.slice(1, -1)}</strong>
      ) : (
        <span key={i}>{part}</span>
      )
    );
  }

  return (
    <div className="flex justify-center w-full" style={{ fontFamily: "system-ui, sans-serif" }}>
      <div
        className="flex flex-col w-full overflow-hidden"
        style={{ maxWidth: 420, height: 720, borderRadius: 16, boxShadow: "0 10px 40px rgba(0,0,0,.25)", position: "relative" }}
      >
        {/* Header */}
        <div className="flex items-center px-3 py-2" style={{ background: brand, color: C.headerText }}>
          <div
            className="flex items-center justify-center mr-3"
            style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,.18)", fontSize: 22 }}
          >
            {mascot}
          </div>
          <div className="flex-1 leading-tight">
            <div style={{ fontWeight: 600 }}>{appName}</div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>
              {loading ? "digitando…" : BOT.tagline}
            </div>
          </div>
          <button
            onClick={() => setShowSettings(true)}
            aria-label="Configurações"
            style={{ background: "transparent", border: "none", color: "#fff", fontSize: 20, padding: 6, cursor: "pointer" }}
          >
            ⚙️
          </button>
        </div>

        {/* Tabs */}
        <div className="flex" style={{ background: brand }}>
          {[
            ["chat", "Conversa"],
            ["agenda", `Agenda${ativos.length ? ` · ${ativos.length}` : ""}`],
            ["calendario", "Calendário"],
            ["notas", `Notas${notas.length ? ` · ${notas.length}` : ""}`],
            ["financeiro", "Financeiro"],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className="flex-1"
              style={{
                color: C.headerText,
                fontSize: 10.5,
                fontWeight: 600,
                padding: "9px 1px",
                whiteSpace: "nowrap",
                opacity: tab === k ? 1 : 0.7,
                borderBottom: tab === k ? "3px solid rgba(255,255,255,.95)" : "3px solid transparent",
                background: "transparent",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ----- CHAT ----- */}
        {tab === "chat" && (
          <>
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-3 py-3"
              style={{ background: C.chatBg }}
            >
              {messages.map((m, i) => (
                <div
                  key={i}
                  className="flex mb-2"
                  style={{ justifyContent: m.from === "me" ? "flex-end" : "flex-start" }}
                >
                  <div
                    style={{
                      maxWidth: "78%",
                      background: m.from === "me" ? C.sent : C.received,
                      color: C.text,
                      padding: "6px 9px",
                      borderRadius: 8,
                      fontSize: 14,
                      lineHeight: 1.35,
                      whiteSpace: "pre-wrap",
                      boxShadow: "0 1px 1px rgba(0,0,0,.08)",
                    }}
                  >
                    {renderText(m.text)}
                    <div style={{ fontSize: 10, color: C.sub, textAlign: "right", marginTop: 2 }}>
                      {m.time}
                    </div>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex mb-2">
                  <div
                    style={{
                      background: C.received,
                      padding: "8px 12px",
                      borderRadius: 8,
                      fontSize: 14,
                      color: C.sub,
                    }}
                  >
                    digitando…
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="flex items-center px-2 py-2" style={{ background: C.inputBg }}>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder="Escreve aqui o que precisa fazer…"
                className="flex-1 px-3 py-2"
                style={{ borderRadius: 20, border: "none", outline: "none", fontSize: 14, background: "#fff" }}
              />
              <button
                onClick={send}
                disabled={loading}
                className="flex items-center justify-center ml-2"
                style={{ width: 42, height: 42, borderRadius: "50%", background: brand, border: "none", color: "#fff", fontSize: 18 }}
              >
                ➤
              </button>
            </div>
          </>
        )}

        {/* ----- AGENDA ----- */}
        {tab === "agenda" && (
          <div className="flex-1 overflow-y-auto px-3 py-3" style={{ background: "#F7F8FA" }}>
            {ativos.length === 0 && done.length === 0 && (
              <div style={{ textAlign: "center", color: C.sub, marginTop: 60, fontSize: 14 }}>
                Nada por aqui ainda.
                <br />
                Volta pra conversa e me conta o que você precisa fazer 👋
              </div>
            )}

            {Object.entries(groups).map(([label, list]) => (
              <Section key={label} title={label} color={brand}>
                {list.map((it) => (
                  <Row key={it.id} it={it} onToggle={toggleDone} onRemove={remove} />
                ))}
              </Section>
            ))}

            {undated.length > 0 && (
              <Section title="A fazer (sem data)" color={brand}>
                {undated.map((it) => (
                  <Row key={it.id} it={it} onToggle={toggleDone} onRemove={remove} />
                ))}
              </Section>
            )}

            {done.length > 0 && (
              <Section title="Concluído" color={C.sub}>
                {done.map((it) => (
                  <Row key={it.id} it={it} onToggle={toggleDone} onRemove={remove} done />
                ))}
              </Section>
            )}
          </div>
        )}

        {/* ----- CALENDÁRIO ----- */}
        {tab === "calendario" && (
          <CalendarView
            items={items}
            month={calMonth}
            setMonth={setCalMonth}
            selDay={selDay}
            setSelDay={setSelDay}
            onToggle={toggleDone}
            onRemove={remove}
            brand={brand}
          />
        )}

        {/* ----- NOTAS ----- */}
        {tab === "notas" && (
          <NotesView notas={notas} onAdd={addNote} onEdit={editItem} onRemove={remove} brand={brand} />
        )}

        {/* ----- FINANCEIRO ----- */}
        {tab === "financeiro" && (
          <FinanceView finances={finances} onAdd={addFinance} onRemove={remove} brand={brand} split={split} />
        )}

        {showSettings && (
          <SettingsPanel
            appName={appName}
            setAppName={setAppName}
            mascot={mascot}
            setMascot={setMascot}
            brand={brand}
            setBrand={setBrand}
            split={split}
            setSplit={setSplit}
            onClose={() => setShowSettings(false)}
          />
        )}
      </div>
    </div>
  );
}

function Section({ title, color, children }) {
  return (
    <div className="mb-4">
      <div style={{ fontSize: 12, fontWeight: 700, color, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
        {title}
      </div>
      <div>{children}</div>
    </div>
  );
}

function Row({ it, onToggle, onRemove, done }) {
  return (
    <div
      className="flex items-center mb-2 px-3 py-2"
      style={{ background: "#fff", borderRadius: 10, boxShadow: "0 1px 2px rgba(0,0,0,.06)" }}
    >
      <button
        onClick={() => onToggle(it.id)}
        className="flex items-center justify-center mr-3"
        style={{
          width: 22,
          height: 22,
          borderRadius: it.type === "event" ? 6 : "50%",
          border: `2px solid ${done ? "#25D366" : "#cbd5d8"}`,
          background: done ? "#25D366" : "transparent",
          color: "#fff",
          fontSize: 13,
          flexShrink: 0,
        }}
      >
        {done ? "✓" : ""}
      </button>
      <div className="flex-1" style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: 14,
            color: "#111B21",
            textDecoration: done ? "line-through" : "none",
            opacity: done ? 0.55 : 1,
          }}
        >
          {it.type === "event" ? "📅 " : ""}
          {it.title}
        </div>
        {(it.date || it.time) && (
          <div style={{ fontSize: 12, color: "#667781", marginTop: 1 }}>
            {dateLabel(it.date)}
            {it.time ? ` · ${it.time}` : ""}
          </div>
        )}
      </div>
      <button
        onClick={() => onRemove(it.id)}
        style={{ background: "transparent", border: "none", color: "#c0c7cb", fontSize: 16, padding: 4 }}
      >
        ×
      </button>
    </div>
  );
}

function CalendarView({ items, month, setMonth, selDay, setSelDay, onToggle, onRemove, brand }) {
  const y = month.getFullYear();
  const mo = month.getMonth();
  const meses = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  const iso = (d) => `${y}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const startWeekday = new Date(y, mo, 1).getDay();
  const daysInMonth = new Date(y, mo + 1, 0).getDate();
  const today = todayISO();

  const ativos = items.filter((i) => !i.done && i.date);
  const dayHasTask = (d) => ativos.some((i) => i.date === iso(d) && i.type === "task");
  const dayHasEvent = (d) => ativos.some((i) => i.date === iso(d) && i.type === "event");

  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const dayItems = items
    .filter((i) => i.date === selDay && (i.type === "task" || i.type === "event"))
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  const prev = () => setMonth(new Date(y, mo - 1, 1));
  const next = () => setMonth(new Date(y, mo + 1, 1));

  return (
    <div className="flex-1 overflow-y-auto" style={{ background: "#F7F8FA" }}>
      {/* Cabeçalho do mês */}
      <div className="flex items-center justify-between px-4 py-3" style={{ background: "#fff" }}>
        <button onClick={prev} style={{ background: "transparent", border: "none", fontSize: 20, color: brand, padding: 4 }}>
          ‹
        </button>
        <div style={{ fontWeight: 700, color: C.text, fontSize: 15 }}>
          {meses[mo]} {y}
        </div>
        <button onClick={next} style={{ background: "transparent", border: "none", fontSize: 20, color: brand, padding: 4 }}>
          ›
        </button>
      </div>

      {/* Dias da semana */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", background: "#fff", paddingBottom: 4 }}>
        {["D", "S", "T", "Q", "Q", "S", "S"].map((w, i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 11, color: C.sub, fontWeight: 600 }}>
            {w}
          </div>
        ))}
      </div>

      {/* Grade */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", background: "#fff", padding: "4px 6px 12px" }}>
        {cells.map((d, idx) => {
          if (d === null) return <div key={idx} />;
          const cellIso = iso(d);
          const isToday = cellIso === today;
          const isSel = cellIso === selDay;
          return (
            <button
              key={idx}
              onClick={() => setSelDay(cellIso)}
              className="flex flex-col items-center justify-center"
              style={{ border: "none", background: "transparent", padding: "5px 0", cursor: "pointer" }}
            >
              <div
                className="flex items-center justify-center"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  fontSize: 13,
                  fontWeight: isToday ? 700 : 400,
                  color: isSel ? "#fff" : isToday ? brand : C.text,
                  background: isSel ? brand : isToday ? `${brand}22` : "transparent",
                }}
              >
                {d}
              </div>
              <div className="flex" style={{ gap: 2, height: 6, marginTop: 2 }}>
                {dayHasEvent(d) && <span style={{ width: 5, height: 5, borderRadius: "50%", background: C.blue }} />}
                {dayHasTask(d) && <span style={{ width: 5, height: 5, borderRadius: "50%", background: C.green }} />}
              </div>
            </button>
          );
        })}
      </div>

      {/* Legenda */}
      <div className="flex items-center justify-center" style={{ gap: 16, padding: "6px 0", fontSize: 11, color: C.sub }}>
        <span className="flex items-center" style={{ gap: 4 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: C.blue, display: "inline-block" }} /> compromisso
        </span>
        <span className="flex items-center" style={{ gap: 4 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: C.green, display: "inline-block" }} /> tarefa
        </span>
      </div>

      {/* Itens do dia selecionado */}
      <div className="px-3 py-3">
        <div style={{ fontSize: 12, fontWeight: 700, color: brand, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
          {dateLabel(selDay)}
        </div>
        {dayItems.length === 0 ? (
          <div style={{ color: C.sub, fontSize: 14, paddingTop: 4 }}>Nada marcado nesse dia.</div>
        ) : (
          dayItems.map((it) => (
            <Row key={it.id} it={it} onToggle={onToggle} onRemove={onRemove} done={it.done} />
          ))
        )}
      </div>
    </div>
  );
}

function NotesView({ notas, onAdd, onEdit, onRemove, brand }) {
  const [draft, setDraft] = useState("");
  const save = () => {
    if (draft.trim()) {
      onAdd(draft);
      setDraft("");
    }
  };
  return (
    <div className="flex-1 overflow-y-auto px-3 py-3" style={{ background: "#F7F8FA" }}>
      {/* Anotar direto */}
      <div className="flex items-start mb-4" style={{ gap: 8 }}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              save();
            }
          }}
          placeholder="Escreve uma anotação…"
          rows={1}
          style={{
            flex: 1,
            resize: "none",
            border: "none",
            outline: "none",
            borderRadius: 10,
            padding: "10px 12px",
            fontSize: 14,
            background: "#fff",
            boxShadow: "0 1px 2px rgba(0,0,0,.06)",
            fontFamily: "inherit",
          }}
        />
        <button
          onClick={save}
          style={{ background: brand, color: "#fff", border: "none", borderRadius: 10, padding: "10px 14px", fontSize: 14, fontWeight: 600, flexShrink: 0 }}
        >
          Salvar
        </button>
      </div>

      {notas.length === 0 ? (
        <div style={{ textAlign: "center", color: C.sub, marginTop: 50, fontSize: 14, lineHeight: 1.5 }}>
          Nada anotado ainda 📝
          <br />
          Escreve aí em cima, ou manda no chat que eu guardo aqui.
        </div>
      ) : (
        notas.map((n) => <NoteCard key={n.id} note={n} onEdit={onEdit} onRemove={onRemove} />)
      )}
    </div>
  );
}

function NoteCard({ note, onEdit, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(note.title);
  const commit = () => {
    setEditing(false);
    const t = val.trim();
    if (t && t !== note.title) onEdit(note.id, t);
    else setVal(note.title);
  };
  return (
    <div className="mb-2 px-3 py-2 flex items-start" style={{ background: "#FFF8C5", borderRadius: 10, boxShadow: "0 1px 2px rgba(0,0,0,.06)" }}>
      {editing ? (
        <textarea
          autoFocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commit();
            }
          }}
          rows={Math.max(1, val.split("\n").length)}
          style={{ flex: 1, resize: "none", border: "none", outline: "none", background: "transparent", fontSize: 14, lineHeight: 1.4, fontFamily: "inherit", color: "#5b4e00" }}
        />
      ) : (
        <div
          onClick={() => setEditing(true)}
          style={{ flex: 1, fontSize: 14, lineHeight: 1.4, whiteSpace: "pre-wrap", color: "#5b4e00", cursor: "text" }}
        >
          {note.title}
        </div>
      )}
      <button
        onClick={() => onRemove(note.id)}
        style={{ background: "transparent", border: "none", color: "#b8a93a", fontSize: 16, padding: "0 0 0 8px", flexShrink: 0 }}
      >
        ×
      </button>
    </div>
  );
}

function SettingsPanel({ appName, setAppName, mascot, setMascot, brand, setBrand, split, setSplit, onClose }) {
  const somaPct = split.reduce((s, b) => s + (Number(b.pct) || 0), 0);
  return (
    <div
      className="flex flex-col"
      style={{ position: "absolute", inset: 0, background: "#fff", borderRadius: 16, zIndex: 30 }}
    >
      {/* Header */}
      <div className="flex items-center px-3 py-3" style={{ background: brand, color: "#fff" }}>
        <button
          onClick={onClose}
          aria-label="Voltar"
          style={{ background: "transparent", border: "none", color: "#fff", fontSize: 22, padding: "0 8px 0 0", cursor: "pointer" }}
        >
          ‹
        </button>
        <div style={{ fontWeight: 600, fontSize: 16 }}>Configurações</div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {/* Preview */}
        <div className="flex items-center px-3 py-3 mb-5" style={{ background: brand, borderRadius: 12, color: "#fff" }}>
          <div
            className="flex items-center justify-center mr-3"
            style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(255,255,255,.18)", fontSize: 24 }}
          >
            {mascot}
          </div>
          <div className="leading-tight">
            <div style={{ fontWeight: 600 }}>{appName || "Sem nome"}</div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>nunca esquece nada</div>
          </div>
        </div>

        {/* Nome */}
        <Label>Nome do app</Label>
        <input
          value={appName}
          onChange={(e) => setAppName(e.target.value)}
          maxLength={20}
          placeholder="Como ele vai se chamar?"
          className="w-full px-3 py-2 mb-5"
          style={{ border: "1px solid #d9dde0", borderRadius: 10, outline: "none", fontSize: 15 }}
        />

        {/* Carinha */}
        <Label>Carinha</Label>
        <div className="mb-5" style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 8 }}>
          {MASCOTS.map((m) => (
            <button
              key={m}
              onClick={() => setMascot(m)}
              className="flex items-center justify-center"
              style={{
                fontSize: 24,
                padding: "8px 0",
                borderRadius: 10,
                cursor: "pointer",
                background: mascot === m ? `${brand}22` : "#f3f4f6",
                border: mascot === m ? `2px solid ${brand}` : "2px solid transparent",
              }}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Cor */}
        <Label>Cor</Label>
        <div className="mb-2" style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 8 }}>
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => setBrand(t.color)}
              aria-label={t.label}
              className="flex items-center justify-center"
              style={{
                height: 40,
                borderRadius: 10,
                background: t.color,
                cursor: "pointer",
                border: brand === t.color ? "3px solid #111" : "3px solid transparent",
                boxShadow: "inset 0 0 0 2px rgba(255,255,255,.35)",
                color: "#fff",
                fontSize: 16,
              }}
            >
              {brand === t.color ? "✓" : ""}
            </button>
          ))}
        </div>

        {/* Divisão do lucro */}
        <Label>Divisão do lucro (%)</Label>
        <div style={{ fontSize: 12, color: "#667781", marginTop: -4, marginBottom: 8 }}>
          Como o lucro é repartido. O coach usa isso pra sugerir no chat.
        </div>
        {split.map((b, i) => (
          <div key={i} className="flex items-center mb-2" style={{ gap: 8 }}>
            <input
              value={b.label}
              onChange={(e) => setSplit(split.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              className="flex-1 px-3 py-2"
              style={{ border: "1px solid #d9dde0", borderRadius: 10, outline: "none", fontSize: 14 }}
            />
            <div className="flex items-center px-2" style={{ border: "1px solid #d9dde0", borderRadius: 10, width: 78 }}>
              <input
                value={b.pct}
                onChange={(e) =>
                  setSplit(split.map((x, j) => (j === i ? { ...x, pct: Number(String(e.target.value).replace(/[^0-9]/g, "")) || 0 } : x)))
                }
                inputMode="numeric"
                className="py-2"
                style={{ border: "none", outline: "none", fontSize: 15, width: "100%", textAlign: "right", background: "transparent" }}
              />
              <span style={{ color: "#667781", fontSize: 14, marginLeft: 2 }}>%</span>
            </div>
          </div>
        ))}
        <div style={{ fontSize: 12, color: somaPct === 100 ? "#667781" : GASTO, marginBottom: 4 }}>
          {somaPct === 100 ? "Soma 100% ✓" : `Soma ${somaPct}% — ajuste pra fechar 100%`}
        </div>
      </div>

      <div className="px-4 py-3">
        <button
          onClick={onClose}
          className="w-full"
          style={{ background: brand, color: "#fff", border: "none", borderRadius: 12, padding: "12px 0", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
        >
          Pronto
        </button>
      </div>
    </div>
  );
}

function Label({ children }) {
  return (
    <div style={{ fontSize: 12, fontWeight: 700, color: "#667781", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
      {children}
    </div>
  );
}

// ---- Financeiro ----
const IN_PLATFORMS = ["99", "Ketta", "iFood", "Outros"];
const OUT_CATS = ["Manutenção", "Alimentação", "Outros"];
const PLAT_COLOR = {
  "99": "#F28C00",
  iFood: "#EA1D2C",
  Ketta: "#6C4AB6",
  Outros: "#9AA0A6",
  Combustível: "#E08A00",
  Manutenção: "#1D6FB8",
  Alimentação: "#0E7C7B",
};
const brl = (n) => (n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const GANHO = "#1FA363";
const GASTO = "#D64545";
const REPASSE = "#C97A1A";
const toNum = (v) => {
  const n = Number(String(v).replace(",", "."));
  return isFinite(n) ? n : 0;
};
const isFuel = (f) => f.platform === "Combustível" || f.litros != null;

function Seg({ options, value, onChange, activeColor }) {
  return (
    <div className="flex" style={{ background: "#eef0f2", borderRadius: 9, padding: 3 }}>
      {options.map(([k, label]) => (
        <button
          key={k}
          onClick={() => onChange(k)}
          className="flex-1"
          style={{
            border: "none",
            borderRadius: 7,
            padding: "6px 0",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            background: value === k ? (activeColor || "#fff") : "transparent",
            color: value === k ? (activeColor ? "#fff" : "#111B21") : "#667781",
            boxShadow: value === k && !activeColor ? "0 1px 2px rgba(0,0,0,.12)" : "none",
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Chips({ options, value, onChange, brand }) {
  return (
    <div className="flex" style={{ gap: 6, flexWrap: "wrap" }}>
      {options.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          style={{
            border: value === p ? `2px solid ${brand}` : "2px solid #e4e6e9",
            background: value === p ? `${brand}14` : "#fff",
            color: "#111B21",
            borderRadius: 20,
            padding: "5px 12px",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          {p}
        </button>
      ))}
    </div>
  );
}

function MoneyInput({ value, onChange, placeholder, onEnter }) {
  return (
    <div className="flex items-center flex-1 px-3" style={{ border: "1px solid #d9dde0", borderRadius: 10 }}>
      <span style={{ color: "#667781", fontSize: 15, marginRight: 4 }}>R$</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter && onEnter()}
        inputMode="decimal"
        placeholder={placeholder || "0,00"}
        className="flex-1 py-2"
        style={{ border: "none", outline: "none", fontSize: 16, width: "100%", background: "transparent" }}
      />
    </div>
  );
}

function FinanceView({ finances, onAdd, onRemove, brand, split }) {
  const [period, setPeriod] = useState("hoje");
  const [mode, setMode] = useState("in");

  // ganho
  const [gAmount, setGAmount] = useState("");
  const [gPlat, setGPlat] = useState("99");
  // gasto
  const [eAmount, setEAmount] = useState("");
  const [eCat, setECat] = useState("Manutenção");
  // abastecer
  const [fLitros, setFLitros] = useState("");
  const [fPreco, setFPreco] = useState("");
  const [fKm, setFKm] = useState("");

  const inPeriod = (iso) => {
    if (period === "hoje") return iso === todayISO();
    if (period === "mes") return iso.slice(0, 7) === todayISO().slice(0, 7);
    const d = new Date(iso + "T00:00:00");
    const now = new Date(todayISO() + "T00:00:00");
    const diff = (now - d) / 86400000;
    return diff >= 0 && diff < 7;
  };

  const list = finances.filter((f) => inPeriod(f.date));
  const ins = list.filter((f) => f.fin === "in");
  const outs = list.filter((f) => f.fin === "out");
  const ganhos = ins.reduce((s, f) => s + f.amount, 0);
  const gastos = outs.reduce((s, f) => s + f.amount, 0);
  const resultado = ganhos - gastos;
  const fuelOuts = outs.filter(isFuel);
  const totalComb = fuelOuts.reduce((s, f) => s + f.amount, 0);
  const totalLitros = fuelOuts.reduce((s, f) => s + (f.litros || 0), 0);
  const totalKm = fuelOuts.reduce((s, f) => s + (f.km || 0), 0);
  const custoKm = totalKm > 0 ? totalComb / totalKm : null;

  const porPlat = {};
  ins.forEach((f) => {
    porPlat[f.platform] = (porPlat[f.platform] || 0) + f.amount;
  });
  const platEntries = Object.entries(porPlat).sort((a, b) => b[1] - a[1]);
  const maxPlat = Math.max(1, ...platEntries.map((e) => e[1]));

  const recentes = [...list].reverse();

  const fuelTotal = toNum(fLitros) * toNum(fPreco);

  const lancar = () => {
    if (mode === "in") {
      const amt = toNum(gAmount);
      if (amt <= 0) return;
      onAdd({ fin: "in", amount: amt, platform: gPlat });
      setGAmount("");
    } else if (mode === "out") {
      const amt = toNum(eAmount);
      if (amt <= 0) return;
      onAdd({ fin: "out", amount: amt, platform: eCat });
      setEAmount("");
    } else {
      if (fuelTotal <= 0) return;
      onAdd({
        fin: "out",
        amount: fuelTotal,
        platform: "Combustível",
        litros: toNum(fLitros) || null,
        precoLitro: toNum(fPreco) || null,
        km: toNum(fKm) || null,
      });
      setFLitros("");
      setFPreco("");
      setFKm("");
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3" style={{ background: "#F7F8FA" }}>
      {/* Período */}
      <div className="mb-3">
        <Seg
          options={[["hoje", "Hoje"], ["semana", "7 dias"], ["mes", "Mês"]]}
          value={period}
          onChange={setPeriod}
        />
      </div>

      {/* Resumo — herói é quanto ganhou (sempre positivo) */}
      <div className="px-4 py-4 mb-3" style={{ background: brand, borderRadius: 14, color: "#fff" }}>
        <div style={{ fontSize: 12, opacity: 0.85, marginBottom: 2 }}>Você ganhou no período</div>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>{brl(ganhos)}</div>
        <div className="flex mt-3" style={{ gap: 10 }}>
          <div className="flex-1 px-3 py-2" style={{ background: "rgba(255,255,255,.15)", borderRadius: 10 }}>
            <div style={{ fontSize: 11, opacity: 0.85 }}>Gastos</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{brl(gastos)}</div>
          </div>
          <div className="flex-1 px-3 py-2" style={{ background: "rgba(255,255,255,.15)", borderRadius: 10 }}>
            <div style={{ fontSize: 11, opacity: 0.85 }}>Resultado</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{brl(resultado)}</div>
          </div>
        </div>
      </div>

      {/* Divisão do lucro (coach) */}
      {resultado > 0 && split && split.length > 0 && (
        <div className="px-3 py-3 mb-3" style={{ background: "#fff", borderRadius: 12, boxShadow: "0 1px 2px rgba(0,0,0,.06)" }}>
          <div style={cardTitle}>Divisão do lucro ({brl(resultado)})</div>
          {split.filter((b) => b.pct > 0).map((b, i) => (
            <div key={i} className="flex justify-between items-center mb-1" style={{ fontSize: 14 }}>
              <span style={{ color: "#111B21" }}>
                {b.label} <span style={{ color: "#667781", fontSize: 12 }}>({b.pct}%)</span>
              </span>
              <span style={{ fontWeight: 700, color: GANHO }}>{brl((resultado * b.pct) / 100)}</span>
            </div>
          ))}
          <div style={{ fontSize: 11, color: "#667781", marginTop: 6 }}>Ajuste os % na engrenagem ⚙️</div>
        </div>
      )}

      {/* Lançar rápido */}
      <div className="px-3 py-3 mb-3" style={{ background: "#fff", borderRadius: 12, boxShadow: "0 1px 2px rgba(0,0,0,.06)" }}>
        <div className="mb-2">
          <Seg
            options={[["in", "Ganho"], ["out", "Gasto"], ["fuel", "Abastecer"]]}
            value={mode}
            onChange={setMode}
            activeColor={mode === "in" ? GANHO : mode === "out" ? GASTO : REPASSE}
          />
        </div>

        {mode === "in" && (
          <>
            <div className="flex items-center mb-2" style={{ gap: 8 }}>
              <MoneyInput value={gAmount} onChange={setGAmount} placeholder="sua taxa (0,00)" onEnter={lancar} />
              <button onClick={lancar} style={btnLancar(brand)}>Lançar</button>
            </div>
            <Chips options={IN_PLATFORMS} value={gPlat} onChange={setGPlat} brand={brand} />
          </>
        )}

        {mode === "out" && (
          <>
            <div className="flex items-center mb-2" style={{ gap: 8 }}>
              <MoneyInput value={eAmount} onChange={setEAmount} onEnter={lancar} />
              <button onClick={lancar} style={btnLancar(brand)}>Lançar</button>
            </div>
            <Chips options={OUT_CATS} value={eCat} onChange={setECat} brand={brand} />
          </>
        )}

        {mode === "fuel" && (
          <>
            <div className="flex mb-2" style={{ gap: 8 }}>
              <div className="flex-1">
                <div style={{ fontSize: 11, color: "#667781", marginBottom: 4 }}>Litros</div>
                <input
                  value={fLitros}
                  onChange={(e) => setFLitros(e.target.value)}
                  inputMode="decimal"
                  placeholder="0"
                  className="w-full px-3 py-2"
                  style={{ border: "1px solid #d9dde0", borderRadius: 10, outline: "none", fontSize: 16 }}
                />
              </div>
              <div className="flex-1">
                <div style={{ fontSize: 11, color: "#667781", marginBottom: 4 }}>R$ / litro</div>
                <input
                  value={fPreco}
                  onChange={(e) => setFPreco(e.target.value)}
                  inputMode="decimal"
                  placeholder="0,00"
                  className="w-full px-3 py-2"
                  style={{ border: "1px solid #d9dde0", borderRadius: 10, outline: "none", fontSize: 16 }}
                />
              </div>
              <div className="flex-1">
                <div style={{ fontSize: 11, color: "#667781", marginBottom: 4 }}>Km (opc.)</div>
                <input
                  value={fKm}
                  onChange={(e) => setFKm(e.target.value)}
                  inputMode="decimal"
                  placeholder="0"
                  className="w-full px-3 py-2"
                  style={{ border: "1px solid #d9dde0", borderRadius: 10, outline: "none", fontSize: 16 }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div style={{ fontSize: 14, color: "#111B21" }}>
                Total: <strong>{brl(fuelTotal)}</strong>
              </div>
              <button onClick={lancar} style={btnLancar(brand)}>Lançar</button>
            </div>
          </>
        )}
      </div>

      {/* Ganhos por plataforma */}
      {platEntries.length > 0 && (
        <div className="px-3 py-3 mb-3" style={{ background: "#fff", borderRadius: 12, boxShadow: "0 1px 2px rgba(0,0,0,.06)" }}>
          <div style={cardTitle}>Ganhos por plataforma</div>
          {platEntries.map(([p, v]) => (
            <div key={p} className="mb-2">
              <div className="flex justify-between" style={{ fontSize: 13, marginBottom: 3 }}>
                <span style={{ fontWeight: 600, color: "#111B21" }}>{p}</span>
                <span style={{ color: "#111B21" }}>{brl(v)}</span>
              </div>
              <div style={{ height: 8, background: "#eef0f2", borderRadius: 6, overflow: "hidden" }}>
                <div style={{ width: `${(v / maxPlat) * 100}%`, height: "100%", background: PLAT_COLOR[p] || brand, borderRadius: 6 }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Combustível */}
      {fuelOuts.length > 0 && (
        <div className="px-3 py-3 mb-3" style={{ background: "#fff", borderRadius: 12, boxShadow: "0 1px 2px rgba(0,0,0,.06)" }}>
          <div style={cardTitle}>Combustível</div>
          <div className="flex" style={{ gap: 10 }}>
            <div className="flex-1">
              <div style={{ fontSize: 11, color: "#667781" }}>Gasto</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: GASTO }}>{brl(totalComb)}</div>
            </div>
            <div className="flex-1">
              <div style={{ fontSize: 11, color: "#667781" }}>Litros</div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{totalLitros.toFixed(1).replace(".", ",")} L</div>
            </div>
            <div className="flex-1">
              <div style={{ fontSize: 11, color: "#667781" }}>Custo/km</div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{custoKm != null ? brl(custoKm) : "—"}</div>
            </div>
          </div>
        </div>
      )}

      {/* Lançamentos */}
      <div style={{ ...cardTitle, paddingLeft: 2 }}>Lançamentos</div>
      {recentes.length === 0 ? (
        <div style={{ textAlign: "center", color: "#667781", fontSize: 14, lineHeight: 1.5, marginTop: 8 }}>
          Nada nesse período 💸
          <br />
          Lança aí em cima, ou manda no chat tipo “fiz 120 na 99”.
        </div>
      ) : (
        recentes.map((f) => {
          const isIn = f.fin === "in";
          const color = PLAT_COLOR[f.platform] || "#9AA0A6";
          return (
            <div key={f.id} className="flex items-center mb-2 px-3 py-2" style={{ background: "#fff", borderRadius: 10, boxShadow: "0 1px 2px rgba(0,0,0,.06)" }}>
              <div
                className="flex items-center justify-center mr-3"
                style={{ width: 34, height: 34, borderRadius: "50%", background: `${color}22`, fontSize: 14, fontWeight: 700, color, flexShrink: 0 }}
              >
                {isIn ? "↑" : "↓"}
              </div>
              <div className="flex-1" style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, color: "#111B21", fontWeight: 500 }}>{f.platform}</div>
                {isFuel(f) && (f.litros || f.km) && (
                  <div style={{ fontSize: 12, color: "#667781" }}>
                    {f.litros ? `${String(f.litros).replace(".", ",")} L` : ""}
                    {f.litros && f.precoLitro ? ` · ${brl(f.precoLitro)}/L` : ""}
                    {f.km ? ` · ${f.km} km` : ""}
                  </div>
                )}
                <div style={{ fontSize: 12, color: "#667781" }}>{dateLabel(f.date)}</div>
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: isIn ? GANHO : GASTO, marginRight: 6 }}>
                {isIn ? "+" : "−"}
                {brl(f.amount)}
              </div>
              <button onClick={() => onRemove(f.id)} style={{ background: "transparent", border: "none", color: "#c0c7cb", fontSize: 16, padding: 4, cursor: "pointer" }}>
                ×
              </button>
            </div>
          );
        })
      )}
    </div>
  );
}

const cardTitle = { fontSize: 12, fontWeight: 700, color: "#667781", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 };
function btnLancar(brand) {
  return { background: brand, color: "#fff", border: "none", borderRadius: 10, padding: "10px 16px", fontSize: 14, fontWeight: 600, flexShrink: 0, cursor: "pointer" };
}
