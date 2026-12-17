import { useState } from 'react';
import { OnlineGate } from '../../ui/OnlineGate';
import { PageHeader } from '../../ui/PageHeader';
import { Segmented } from '../../ui/Segmented';
import { CameraPanel } from './CameraPanel';
import { TextPanel } from './TextPanel';
import { VoicePanel } from './VoicePanel';

type Tab = 'camara' | 'voz' | 'texto';

export function TranslatorPage() {
  const [tab, setTab] = useState<Tab>('camara');
  return (
    <>
      <PageHeader title="Traductor" subtitle="Cámara, voz y texto · japonés y español" />
      <OnlineGate feature="El traductor">
        <div className="stack-lg">
          <Segmented<Tab>
            label="Modo del traductor"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'camara', label: 'Cámara' },
              { value: 'voz', label: 'Voz' },
              { value: 'texto', label: 'Texto' },
            ]}
          />
          {tab === 'camara' && <CameraPanel />}
          {tab === 'voz' && <VoicePanel />}
          {tab === 'texto' && <TextPanel />}
        </div>
      </OnlineGate>
    </>
  );
}
