import * as Select from '@radix-ui/react-select'
import { Check, ChevronDown, Cpu, Gpu, Layers3 } from 'lucide-react'

export type ExecutionTargetOption = { id: string; label: string; description?: string }

type Props = {
  value: string
  options: ExecutionTargetOption[]
  disabled?: boolean
  onChange: (value: string) => void
}

const icons: Record<string, typeof Cpu> = { cpu: Cpu, gpu: Gpu }

export default function ExecutionTargetSelect({ value, options, disabled, onChange }: Props) {
  return <label className="execution-target-field">
    <span>运行设备</span>
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger className="execution-target-trigger" aria-label="选择运行设备">
        <Select.Value/>
        <Select.Icon><ChevronDown size={14}/></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="execution-target-menu" position="popper" side="top" align="start" sideOffset={8}>
          <Select.Viewport>
            <Select.Group>
            <Select.Label className="execution-target-menu-label">运行目标</Select.Label>
            {options.map(option => {
              const Icon = icons[option.id] ?? Layers3
              return <Select.Item className="execution-target-option" value={option.id} key={option.id}>
                <Icon size={15}/>
                <span><Select.ItemText>{option.label}</Select.ItemText>{option.description && <small>{option.description}</small>}</span>
                <Select.ItemIndicator><Check size={14}/></Select.ItemIndicator>
              </Select.Item>
            })}
            </Select.Group>
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  </label>
}
