import React, { Profiler } from 'react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { recordProfilerRender } from '@/shared';
import { ServiceProvider } from './providers/ServiceContext';
import { AppRoutes } from './router/AppRouter';
import { store } from './store';

export const App: React.FC = () => {
  return (
    <Provider store={store}>
      <ServiceProvider>
        <BrowserRouter>
          <Profiler id="AppWorkspace" onRender={recordProfilerRender}>
            <AppRoutes />
          </Profiler>
        </BrowserRouter>
      </ServiceProvider>
    </Provider>
  );
};

export default App;
