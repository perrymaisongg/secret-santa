const currencies = ["RUB", "USD", "EUR", "KZT", "BYN", "UAH", "GEL", "AMD", "AED"];

type Defaults = {
  name?: string;
  description?: string | null;
  budget?: number | null;
  currency?: string;
  exchangeDate?: Date | null;
  avoidMutualPairs?: boolean;
  revealEnabled?: boolean;
};

export function GroupSettingsFields({
  defaults = {},
  lockDrawRules = false,
}: {
  defaults?: Defaults;
  lockDrawRules?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="label" htmlFor="name">Название</label>
        <input id="name" name="name" required maxLength={80} defaultValue={defaults.name} placeholder="Новый год с друзьями" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="description">Описание</label>
        <textarea id="description" name="description" rows={2} maxLength={500} defaultValue={defaults.description ?? ""} placeholder="Где и когда обмениваемся подарками" className="input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr]">
        <div>
          <label className="label" htmlFor="budget">Бюджет подарка</label>
          <input id="budget" name="budget" type="number" min={0} inputMode="numeric" defaultValue={defaults.budget ?? ""} placeholder="3000" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="currency">Валюта</label>
          <select id="currency" name="currency" defaultValue={defaults.currency ?? "RUB"} className="input">
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="exchangeDate">Дата обмена</label>
          <input id="exchangeDate" name="exchangeDate" type="date" defaultValue={defaults.exchangeDate?.toISOString().slice(0, 10)} className="input" />
        </div>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="avoidMutualPairs" defaultChecked={defaults.avoidMutualPairs ?? true} disabled={lockDrawRules} className="mt-0.5 size-4 accent-[var(--accent)]" />
        <span>
          Без взаимных пар
          <span className="block text-muted">Если A дарит B, то B не дарит A.{lockDrawRules && " Меняется только до жеребьёвки."}</span>
        </span>
      </label>
      {lockDrawRules && defaults.avoidMutualPairs && <input type="hidden" name="avoidMutualPairs" value="on" />}
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="revealEnabled" defaultChecked={defaults.revealEnabled ?? true} className="mt-0.5 size-4 accent-[var(--accent)]" />
        <span>
          Раскрыть Сант после обмена
          <span className="block text-muted">Организатор сможет показать всем, кто кому дарил.</span>
        </span>
      </label>
    </div>
  );
}
