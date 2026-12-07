import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import VectorLabRedirect from './components/vector-lab/VectorLabRedirect';
import Root from './Root.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import AdminRoute from './components/common/AdminRoute.jsx';
import RouteError from './components/common/RouteError.jsx';

const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const SignupPage = lazy(() => import('./pages/SignupPage.jsx'));
const GoodsListPage = lazy(() => import('./pages/GoodsListPage.jsx'));
const CharacterPurchaseGate = lazy(() => import('./components/common/CharacterPurchaseGate.jsx'));
const CharacterDesignPage = lazy(() => import('./pages/CharacterDesignPage.jsx'));
const GoodsDetailPage = lazy(() => import('./pages/GoodsDetailPage.jsx'));
const RetailProductPage = lazy(() => import('./pages/RetailProductPage.jsx'));
const DesignerDetailPage = lazy(() => import('./pages/DesignerDetailPage.jsx'));
const DesignersPage = lazy(() => import('./pages/DesignersPage.jsx'));
const CartPage = lazy(() => import('./pages/CartPage.jsx'));
const DemoCheckoutPage = lazy(() => import('./pages/DemoCheckoutPage.jsx'));
const TossTestCheckoutPage = lazy(() => import('./pages/TossTestCheckoutPage.jsx'));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage.jsx'));
const AddressManagePage = lazy(() => import('./pages/AddressManagePage.jsx'));
const ProductCustomPage = lazy(() => import('./pages/ProductCustomPage.jsx'));
const VectorLabPage = lazy(() => import('./pages/VectorLabPage.jsx'));
const AiDesignPage = lazy(() => import('./pages/AiDesignPage.jsx'));
const MyPage = lazy(() => import('./pages/MyPage.jsx'));
const FindIdPage = lazy(() => import('./pages/FindIdPage.jsx'));
const FindPasswordPage = lazy(() => import('./pages/FindPasswordPage.jsx'));
const SocialSignupPage = lazy(() => import('./pages/SocialSignupPage.jsx'));
const SocialCallbackPage = lazy(() => import('./pages/SocialCallbackPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage.jsx'));
const ProductRegistrationRequestPage = lazy(() => import('./pages/ProductRegistrationRequestPage.jsx'));
const NotificationPage = lazy(() => import('./pages/NotificationPage.jsx'));
const Test3dPage = lazy(() => import('./pages/Test3dPage.jsx'));
const HumanPreviewPage = lazy(() => import('./pages/HumanPreviewPage.jsx'));
const DesignerAnalyticsPage = lazy(() => import('./pages/DesignerAnalyticsPage.jsx'));
const DesignVersionPage = lazy(() => import('./pages/DesignVersionPage.jsx'));
const FollowConnectionsPage = lazy(() => import('./pages/FollowConnectionsPage.jsx'));
const GuidePage = lazy(() => import('./pages/GuidePage.jsx'));

export const router = createBrowserRouter([
    { path: '/checkout/toss-test', element: <TossTestCheckoutPage />, errorElement: <RouteError /> },
    {
        path: '/',
        element: <Root />,
        errorElement: <RouteError />,
        children: [
            { index: true, element: <HomePage /> },
            { path: 'studio/*', element: <Navigate to="/goods" replace /> },
            { path: 'login', element: <LoginPage /> },
            { path: 'signup', element: <SignupPage /> },
            { path: 'guide', element: <GuidePage /> },
            { path: 'social/signup', element: <SocialSignupPage /> },
            { path: 'social/callback', element: <SocialCallbackPage /> },
            { path: 'admin/login', element: <AdminLoginPage /> },

            { path: 'goods', element: <GoodsListPage /> },
            { path: 'designs/characters/:slug', element: <CharacterDesignPage /> },
            { path: 'goods/range/:sku', element: <RetailProductPage /> },
            { path: 'goods/:goodsId', element: <GoodsDetailPage /> },
            { path: 'test3d', element: <Test3dPage /> },
            { path: 'human-preview', element: <HumanPreviewPage /> },
            { path: 'designers', element: <DesignersPage /> },
            { path: 'designers/:designerId', element: <DesignerDetailPage /> },

            { path: 'custom', element: <Navigate to="/custom/product" replace /> },
            { path: 'custom/vector-lab', element: <VectorLabRedirect /> },
            { path: 'custom/product', element: <ProtectedRoute><CharacterPurchaseGate><ProductCustomPage /></CharacterPurchaseGate></ProtectedRoute> },
            { path: 'custom/design', element: <ProtectedRoute><CharacterPurchaseGate><VectorLabPage /></CharacterPurchaseGate></ProtectedRoute> },
            { path: 'custom/ai-design', element: <ProtectedRoute><AiDesignPage /></ProtectedRoute> },

            { path: 'cart', element: <ProtectedRoute><CartPage /></ProtectedRoute> },
            { path: 'checkout', element: <Navigate replace to="/cart" /> },
            { path: 'checkout/order/:id', element: <ProtectedRoute><DemoCheckoutPage /></ProtectedRoute> },
            { path: 'checkout/demo/:id', element: <ProtectedRoute><DemoCheckoutPage /></ProtectedRoute> },
            { path: 'checkout/pay/:orderId', element: <Navigate replace to="/cart" /> },
            { path: 'checkout/success', element: <Navigate replace to="/mypage#order-history" /> },
            { path: 'checkout/fail', element: <Navigate replace to="/cart" /> },
            { path: 'orders/:orderId', element: <ProtectedRoute><OrderDetailPage /></ProtectedRoute> },
            { path: 'mypage', element: <ProtectedRoute><MyPage /></ProtectedRoute> },
            { path: 'mypage/follows', element: <ProtectedRoute><FollowConnectionsPage /></ProtectedRoute> },
            { path: 'mypage/analytics', element: <ProtectedRoute><DesignerAnalyticsPage /></ProtectedRoute> },
            { path: 'mypage/designs/:designId', element: <ProtectedRoute><DesignVersionPage /></ProtectedRoute> },
            { path: 'notifications', element: <ProtectedRoute><NotificationPage /></ProtectedRoute> },
            { path: 'mypage/addresses', element: <ProtectedRoute><AddressManagePage /></ProtectedRoute> },
            { path: 'product-registration/request', element: <ProtectedRoute><ProductRegistrationRequestPage /></ProtectedRoute> },
            { path: 'admin', element: <AdminRoute><AdminPage /></AdminRoute> },

            { path: 'find-id', element: <FindIdPage /> },
            { path: 'find-password', element: <FindPasswordPage /> },
        ],
    },
]);
