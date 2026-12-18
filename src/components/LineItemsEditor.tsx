import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import { UNITS } from '../config/defaults.ts'
import { useEditor } from '../editor-context.ts'
import { lineAmount } from '../utils/calculations.ts'
import { formatMoney } from '../utils/money.ts'
import { fieldId } from '../utils/validate.ts'
import { NumberField } from './NumberField.tsx'
import { SuggestInput } from './SuggestInput.tsx'

function toNumber(value: string): number {
  if (value.trim() === '') return 0
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

export function LineItemsEditor() {
  const { doc, catalog, errors, addItem, updateItem, removeItem, moveItem } = useEditor()

  return (
    <div className="space-y-3" id={fieldId('items')}>
      {doc.items.map((item, index) => {
        const query = item.description.trim().toLowerCase()
        const suggestions = catalog
          .filter((entry) => !query || entry.description.toLowerCase().includes(query))
          .slice(0, 6)
          .map((entry) => ({
            id: entry.id,
            label: entry.description,
            hint: `${formatMoney(entry.unitPrice)} · ${entry.unit}`,
          }))
        return (
          <article key={item.id} className="rounded-xl border border-brand-line bg-brand-ice/50 p-3 dark:border-white/10 dark:bg-white/5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-slate dark:text-brand-line">Line {index + 1}</p>
              <div className="flex">
                <button type="button" className="btn-ghost" aria-label="Move line up" disabled={index === 0} onClick={() => moveItem(item.id, -1)}>
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  aria-label="Move line down"
                  disabled={index === doc.items.length - 1}
                  onClick={() => moveItem(item.id, 1)}
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="btn-ghost hover:text-red-600"
                  aria-label={doc.items.length === 1 ? 'Clear line' : 'Remove line'}
                  onClick={() => removeItem(item.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <label className="label" htmlFor={fieldId(`items.${index}.description`)}>
              Description
            </label>
            <SuggestInput
              id={fieldId(`items.${index}.description`)}
              value={item.description}
              placeholder="Website design, hosting, support…"
              invalid={Boolean(errors[`items.${index}.description`])}
              suggestions={suggestions}
              onChange={(value) => updateItem(item.id, { description: value })}
              onPick={(id) => {
                const picked = catalog.find((entry) => entry.id === id)
                if (!picked) return
                updateItem(item.id, { description: picked.description, unit: picked.unit, unitPrice: picked.unitPrice })
              }}
            />
            <FieldError message={errors[`items.${index}.description`]} errorKey={`items.${index}.description`} />
            <div className="mt-3 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="label" htmlFor={fieldId(`items.${index}.qty`)}>
                  Qty
                </label>
                <NumberField
                  id={fieldId(`items.${index}.qty`)}
                  min={0}
                  value={item.qty}
                  invalid={Boolean(errors[`items.${index}.qty`])}
                  onChange={(event) => updateItem(item.id, { qty: toNumber(event.target.value) })}
                />
                <FieldError message={errors[`items.${index}.qty`]} errorKey={`items.${index}.qty`} />
              </div>
              <div>
                <label className="label" htmlFor={fieldId(`items.${index}.unit`)}>
                  Unit
                </label>
                <input
                  id={fieldId(`items.${index}.unit`)}
                  className="field"
                  list="unit-options"
                  value={item.unit}
                  onChange={(event) => updateItem(item.id, { unit: event.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor={fieldId(`items.${index}.unitPrice`)}>
                  Unit price
                </label>
                <NumberField
                  id={fieldId(`items.${index}.unitPrice`)}
                  min={0}
                  value={item.unitPrice}
                  invalid={Boolean(errors[`items.${index}.unitPrice`])}
                  onChange={(event) => updateItem(item.id, { unitPrice: toNumber(event.target.value) })}
                />
                <FieldError message={errors[`items.${index}.unitPrice`]} errorKey={`items.${index}.unitPrice`} />
              </div>
              <div>
                <label className="label" htmlFor={fieldId(`items.${index}.discount`)}>
                  Discount (K)
                </label>
                <NumberField
                  id={fieldId(`items.${index}.discount`)}
                  min={0}
                  value={item.discount}
                  invalid={Boolean(errors[`items.${index}.discount`])}
                  onChange={(event) => updateItem(item.id, { discount: toNumber(event.target.value) })}
                />
                <FieldError message={errors[`items.${index}.discount`]} errorKey={`items.${index}.discount`} />
              </div>
            </div>
            <p className="mt-3 text-right text-sm font-semibold text-brand-navy dark:text-white">Line total {formatMoney(lineAmount(item))}</p>
          </article>
        )
      })}
      <datalist id="unit-options">
        {UNITS.map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>
      {errors.items ? <p className="text-xs font-medium text-red-600 dark:text-red-300">{errors.items}</p> : null}
      <button type="button" className="btn btn-secondary w-full" onClick={addItem}>
        <Plus className="h-4 w-4" />
        Add line
      </button>
    </div>
  )
}

function FieldError({ message, errorKey }: { message?: string; errorKey: string }) {
  if (!message) return null
  return (
    <p id={`${fieldId(errorKey)}-error`} className="mt-1 text-xs font-medium text-red-600 dark:text-red-300">
      {message}
    </p>
  )
}
