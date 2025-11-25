import { useState } from 'react';
import { ModuleSelector } from './components/ModuleSelector';
import { MergeModule } from './components/MergeModule';
import { TranslateModule } from './components/TranslateModule';

type ActiveModule = 'selector' | 'merge' | 'translate';

function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('selector');

  const handleSelectModule = (module: 'merge' | 'translate') => {
    setActiveModule(module);
  };

  const handleBackToSelector = () => {
    setActiveModule('selector');
  };

  return (
    <>
      {activeModule === 'selector' && (
        <ModuleSelector onSelectModule={handleSelectModule} />
      )}
      {activeModule === 'merge' && (
        <MergeModule onBack={handleBackToSelector} />
      )}
      {activeModule === 'translate' && (
        <TranslateModule onBack={handleBackToSelector} />
      )}
    </>
  );
}

export default App;
