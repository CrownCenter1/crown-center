import { Switch, Route, Router as WouterRouter } from "wouter";
import { Component } from "react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Products from "@/pages/Products";
import ProductDetail from "@/pages/ProductDetail";
import CategoryPage from "@/pages/CategoryPage";
import Cart from "@/pages/Cart";
import Checkout from "@/pages/Checkout";
import Wishlist from "@/pages/Wishlist";
import Orders from "@/pages/Orders";
import OrderDetail from "@/pages/OrderDetail";
import Account from "@/pages/Account";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import AdminDashboard from "@/pages/admin/Dashboard";
import AdminProducts from "@/pages/admin/Products";
import AdminProductNew from "@/pages/admin/ProductNew";
import AdminProductEdit from "@/pages/admin/ProductEdit";
import AdminOrders from "@/pages/admin/Orders";
import AdminUsers from "@/pages/admin/Users";
import AdminNotifications from "@/pages/admin/Notifications";
import AdminBanners from "@/pages/admin/Banners";
import AdminCategories from "@/pages/admin/Categories";
import AdminSubCategories from "@/pages/admin/SubCategories";
import AdminCoupons from "@/pages/admin/Coupons";
import AdminStatistics from "@/pages/admin/Statistics";
import AdminSettings from "@/pages/admin/Settings";
import AdminActivityLog from "@/pages/admin/ActivityLog";
import AdminPhoneImport from "@/pages/admin/PhoneImport";
import AdminTrash from "@/pages/admin/Trash";
import AdminTechnicians from "@/pages/admin/Technicians";
import TechniciansPage from "@/pages/Technicians";
import TechnicianDetail from "@/pages/TechnicianDetail";
import NotificationsPage from "@/pages/Notifications";
import ReturnPolicy from "@/pages/ReturnPolicy";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import InstallPrompt from "@/components/InstallPrompt";
import OnboardingModal from "@/components/OnboardingModal";

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error?: Error }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error: Error) { return { hasError: true, error }; }
  componentDidCatch(error: Error) {
    try { localStorage.setItem("__crown_last_error__", error.message + "\n" + error.stack); } catch {}
  }
  render() {
    if (this.state.hasError) {
      const msg = this.state.error?.message || "";
      const stack = this.state.error?.stack || "";
      return (
        <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-4" dir="rtl">
          <div className="text-center max-w-md w-full">
            <p className="text-amber-400 text-2xl mb-2">⚠</p>
            <h2 className="text-white text-lg font-bold mb-2">حدث خطأ غير متوقع</h2>
            {msg && (
              <div className="bg-gray-900 border border-red-800 rounded-lg p-3 mb-4 text-left">
                <p className="text-red-400 text-xs font-mono break-all">{msg}</p>
                {stack && <p className="text-gray-500 text-xs font-mono mt-2 break-all whitespace-pre-wrap">{stack.slice(0, 400)}</p>}
              </div>
            )}
            <button
              onClick={() => { this.setState({ hasError: false }); window.location.href = "/"; }}
              className="bg-amber-400 text-black font-bold px-6 py-2 rounded-xl hover:bg-amber-300"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 15000),
      staleTime: 30000,
    },
  },
});

function Router() {
  usePushNotifications();
  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <Navbar />
      <main className="pb-20 md:pb-0">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/products" component={Products} />
          <Route path="/products/:id" component={ProductDetail} />
          <Route path="/category/:slug" component={CategoryPage} />
          <Route path="/cart" component={Cart} />
          <Route path="/checkout" component={Checkout} />
          <Route path="/wishlist" component={Wishlist} />
          <Route path="/orders" component={Orders} />
          <Route path="/orders/:id" component={OrderDetail} />
          <Route path="/account" component={Account} />
          <Route path="/auth/login" component={Login} />
          <Route path="/auth/register" component={Register} />
          <Route path="/admin" component={AdminDashboard} />
          <Route path="/admin/products" component={AdminProducts} />
          <Route path="/admin/products/new" component={AdminProductNew} />
          <Route path="/admin/products/:id/edit" component={AdminProductEdit} />
          <Route path="/admin/orders" component={AdminOrders} />
          <Route path="/admin/users" component={AdminUsers} />
          <Route path="/admin/notifications" component={AdminNotifications} />
          <Route path="/admin/banners" component={AdminBanners} />
          <Route path="/admin/categories" component={AdminCategories} />
          <Route path="/admin/subcategories" component={AdminSubCategories} />
          <Route path="/admin/coupons" component={AdminCoupons} />
          <Route path="/admin/statistics" component={AdminStatistics} />
          <Route path="/admin/settings" component={AdminSettings} />
          <Route path="/admin/activity" component={AdminActivityLog} />
          <Route path="/admin/phone-import" component={AdminPhoneImport} />
          <Route path="/admin/trash" component={AdminTrash} />
          <Route path="/admin/technicians" component={AdminTechnicians} />
          <Route path="/technicians/:id" component={TechnicianDetail} />
          <Route path="/technicians" component={TechniciansPage} />
          <Route path="/notifications" component={NotificationsPage} />
          <Route path="/return-policy" component={ReturnPolicy} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <BottomNav />
      <InstallPrompt />
      <OnboardingModal />
    </div>
  );
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

function AppInner() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function App() {
  return (
    <AppErrorBoundary>
      {GOOGLE_CLIENT_ID ? (
        <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
          <AppInner />
        </GoogleOAuthProvider>
      ) : (
        <AppInner />
      )}
    </AppErrorBoundary>
  );
}

export default App;
