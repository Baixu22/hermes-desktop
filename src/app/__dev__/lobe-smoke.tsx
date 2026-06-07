/**
 * Dev-only smoke test for @lobehub/ui integration.
 *
 * Renders a gallery of Lobe UI primitives alongside their Hermes-wrapped
 * counterparts so you can visually verify the theme bridge and component
 * adapters at /#/ __dev__/lobe-smoke.
 *
 * Tree-shaken out of production builds (see vite.config.ts / desktop-controller).
 */

import {
  ActionIcon,
  Alert,
  Button as LobeButton,
  Input as LobeInput,
  Modal as LobeModal,
  Select as LobeSelect,
  Tag as LobeTag,
  TextArea as LobeTextArea,
  Tooltip as LobeTooltip,
} from '@lobehub/ui'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

function Section({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 border-b border-border pb-1 text-sm font-semibold text-foreground">{title}</h2>
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </section>
  )
}

export function LobeSmokePage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [switchChecked, setSwitchChecked] = useState(false)

  return (
    <div className="mx-auto max-w-4xl overflow-y-auto p-6 text-xs">
      <h1 className="mb-6 text-lg font-bold text-foreground">Lobe UI Smoke Test</h1>

      {/* ─── Lobe UI Native ──────────────────────────────────────── */}
      <Section title="Lobe UI Button (native)">
        <LobeButton type="primary">Primary</LobeButton>
        <LobeButton>Default</LobeButton>
        <LobeButton type="dashed">Dashed</LobeButton>
        <LobeButton type="text">Text</LobeButton>
        <LobeButton type="link">Link</LobeButton>
        <LobeButton danger>Danger</LobeButton>
        <LobeButton size="small">Small</LobeButton>
        <LobeButton size="large">Large</LobeButton>
      </Section>

      <Section title="Hermes Button (wrapped)">
        <Button variant="default">Default</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="link">Link</Button>
        <Button variant="text">Text</Button>
        <Button variant="textStrong">TextStrong</Button>
        <Button size="xs">XS</Button>
        <Button size="sm">SM</Button>
        <Button size="lg">LG</Button>
      </Section>

      {/* ─── Input ───────────────────────────────────────────────── */}
      <Section title="Lobe UI Input (native)">
        <LobeInput placeholder="Lobe input" />
        <LobeInput placeholder="With shadow" shadow />
      </Section>

      <Section title="Hermes Input (wrapped)">
        <Input placeholder="Hermes input" />
        <Input placeholder="Small" size="sm" />
        <Input placeholder="Large" size="lg" />
      </Section>

      {/* ─── Textarea ────────────────────────────────────────────── */}
      <Section title="Textarea">
        <LobeTextArea placeholder="Lobe TextArea" rows={3} />
        <Textarea placeholder="Hermes Textarea" />
      </Section>

      {/* ─── Select ──────────────────────────────────────────────── */}
      <Section title="Select">
        <LobeSelect
          options={[
            { label: 'Option A', value: 'a' },
            { label: 'Option B', value: 'b' },
            { label: 'Option C', value: 'c' },
          ]}
          placeholder="Pick one"
          style={{ width: 200 }}
        />
      </Section>

      {/* ─── Badge / Tag ─────────────────────────────────────────── */}
      <Section title="Badge / Tag">
        <LobeTag color="blue">Lobe Tag</LobeTag>
        <LobeTag variant="filled">Filled</LobeTag>
        <LobeTag variant="outlined">Outlined</LobeTag>
        <LobeTag variant="borderless">Borderless</LobeTag>
        <Badge variant="default">Hermes Default</Badge>
        <Badge variant="muted">Muted</Badge>
        <Badge variant="destructive">Destructive</Badge>
        <Badge variant="outline">Outline</Badge>
      </Section>

      {/* ─── ActionIcon ──────────────────────────────────────────── */}
      <Section title="ActionIcon">
        <ActionIcon icon="⚡" title="Lightning" />
        <ActionIcon active icon="🔥" title="Fire" />
        <ActionIcon icon="⚡" size="small" title="Small" />
        <ActionIcon icon="🔥" size="large" title="Large" />
      </Section>

      {/* ─── Tooltip ─────────────────────────────────────────────── */}
      <Section title="Tooltip">
        <LobeTooltip title="Lobe tooltip — instant!">
          <LobeButton>Hover me (Lobe)</LobeButton>
        </LobeTooltip>
      </Section>

      {/* ─── Switch ──────────────────────────────────────────────── */}
      <Section title="Switch">
        <div className="flex items-center gap-2">
          <Switch checked={switchChecked} onCheckedChange={setSwitchChecked} />
          <span className="text-muted-foreground">{switchChecked ? 'On' : 'Off'}</span>
        </div>
      </Section>

      {/* ─── Alert ───────────────────────────────────────────────── */}
      <Section title="Alert">
        <Alert message="Info alert" type="info" />
        <Alert message="Success alert" type="success" />
        <Alert message="Warning alert" type="warning" />
        <Alert message="Error alert" type="error" />
      </Section>

      {/* ─── Modal ───────────────────────────────────────────────── */}
      <Section title="Modal (Dialog)">
        <LobeButton onClick={() => setModalOpen(true)} type="primary">
          Open Lobe Modal
        </LobeButton>
        <LobeModal
          afterClose={() => setModalOpen(false)}
          onCancel={() => setModalOpen(false)}
          open={modalOpen}
          title="Lobe Modal"
        >
          <p className="text-sm text-foreground">
            This is a Lobe UI Modal rendered inside the Hermes theme context.
          </p>
        </LobeModal>
      </Section>
    </div>
  )
}
