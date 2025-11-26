import { useState } from 'react';
import { ModuleSelector } from './components/ModuleSelector';
import { MergeModule } from './components/MergeModule';
import { TranslateModule } from './components/TranslateModule';
import { SplitModule } from './components/SplitModule';

type ActiveModule = 'selector' | 'merge' | 'translate' | 'split';

function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('selector');

  const handleSelectModule = (module: 'merge' | 'translate' | 'split') => {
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
      {activeModule === 'split' && (
        <SplitModule onBack={handleBackToSelector} />
      )}
    </>
  );
}

export default App;
