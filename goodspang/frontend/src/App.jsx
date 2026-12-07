import { Suspense } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import RouteFallback from './components/common/RouteFallback.jsx';
import { ModalProvider } from './contexts/ModalContext.jsx';
import { queryClient } from './lib/queryClient.js';
import { router } from './Router.jsx';

function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <ModalProvider>
                <Suspense fallback={<RouteFallback />}>
                    <RouterProvider router={router} />
                </Suspense>
            </ModalProvider>
        </QueryClientProvider>
    );
}

export default App;
