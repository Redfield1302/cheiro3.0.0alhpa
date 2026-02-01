import { useState } from "react";
import { createTenant } from "../lib/pdvApi";

export default function TenantSignup({ onDone }) {
  const [name, setName] = useState("minhapizzaria");
  const [segment, setSegment] = useState("pizzaria");
  const [logoUrl, setLogoUrl] = useState("");
  const [rulesJson, setRulesJson] = useState("{}");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    setErr(""); setMsg("");
    try {
      const parsedRules = rulesJson?.trim() ? JSON.parse(rulesJson) : {};
      const resp = await createTenant({
        name,
        segment,
        logoUrl: logoUrl || null,
        rulesJson: parsedRules,
      });

      const tenantId = resp?.tenant?.id;
      if (!tenantId) throw new Error("Tenant criado, mas sem id na resposta");

      localStorage.setItem("tenantId", tenantId);
      setMsg(`Tenant criado: ${tenantId}`);
      onDone?.(tenantId);
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <div style={{ padding: 16, fontFamily: "system-ui", maxWidth: 520 }}>
      <h2>1) Cadastro do Estabelecimento</h2>

      <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
        <label>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} style={{ width: "100%", padding: 10 }} />
        </label>

        <label>
          Segmento
          <select value={segment} onChange={(e) => setSegment(e.target.value)} style={{ width: "100%", padding: 10 }}>
            <option value="pizzaria">pizzaria</option>
            <option value="lanchonete">lanchonete</option>
            <option value="barbearia">barbearia</option>
          </select>
        </label>

        <label>
          Logo URL (opcional)
          <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} style={{ width: "100%", padding: 10 }} />
        </label>

        <label>
          rulesJson (opcional — JSON)
          <textarea value={rulesJson} onChange={(e) => setRulesJson(e.target.value)} rows={4} style={{ width: "100%", padding: 10 }} />
        </label>

        <button type="submit" style={{ padding: 12 }}>Criar Estabelecimento</button>
      </form>

      {msg && <div style={{ marginTop: 10, padding: 10, border: "1px solid #9f9" }}>{msg}</div>}
      {err && <div style={{ marginTop: 10, padding: 10, border: "1px solid #f99" }}>Erro: {err}</div>}

      <p style={{ opacity: 0.75, marginTop: 12 }}>
        Se esse endpoint ainda não existir no backend, crie o Tenant no Prisma Studio e cole o tenantId manualmente na tela 2/3.
      </p>
    </div>
  );
}
 