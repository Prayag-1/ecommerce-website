import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown, Heart, LogOut, Package, ShoppingBag, User, LayoutDashboard, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import api from '../../services/api';
import SearchBarWithQuery from '../ui/SearchBarWithQuery';
import MobileSearchBarWithQuery from '../ui/MobileSearchBarWithQuery';
import BrandLogo from './BrandLogo';

const NAV_LINKS = [
  { to: '/products', label: 'Shop all' },
  { to: '/brands', label: 'Brands' },
  { to: '/flash-deals', label: 'Deals' },
  { to: '/videos', label: 'Videos' }
];

const navClass = ({ isActive }) =>
  `px-3 h-9 inline-flex items-center rounded-lg text-sm font-medium transition-colors ${
    isActive ? 'text-gray-900 bg-gray-100' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
  }`;

// Categories panel: top-level categories as columns with their sub-categories
const CategoriesMenu = ({ categories }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const top = categories.filter(c => !c.parentId || c.level === 0);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className={`px-3 h-9 inline-flex items-center gap-1 rounded-lg text-sm font-medium transition-colors ${
          open ? 'text-gray-900 bg-gray-100' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
        }`}
      >
        Categories
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-2 w-[min(720px,90vw)] rounded-card border border-gray-200 bg-white p-5 shadow-lg">
          {top.length === 0 ? (
            <p className="text-sm text-gray-500">No categories yet.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 max-h-[60vh] overflow-y-auto">
              {top.map(cat => (
                <div key={cat._id}>
                  <Link to={`/category/${cat.slug}`} className="text-sm font-semibold text-gray-900 hover:text-primary-600">
                    {cat.name}
                  </Link>
                  {cat.children?.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {cat.children.slice(0, 6).map(child => (
                        <li key={child._id}>
                          <Link to={`/category/${child.slug}`} className="text-sm text-gray-600 hover:text-gray-900">
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="mt-5 border-t border-gray-200 pt-4">
            <Link to="/categories" className="inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
              All categories <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

const AccountMenu = ({ user, onLogout }) => {
  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();
  const item = 'flex items-center gap-2.5 rounded-md px-2.5 h-9 text-sm text-gray-700 outline-none cursor-pointer data-[highlighted]:bg-gray-100 data-[highlighted]:text-gray-900';
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="h-9 w-9 shrink-0 rounded-full bg-secondary-700 text-white text-sm font-semibold hover:bg-secondary-800 transition-colors"
        >
          {initial}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className="z-[60] w-60 rounded-card border border-gray-200 bg-white p-1.5 shadow-lg">
          <div className="px-2.5 py-2">
            <p className="text-sm font-semibold text-gray-900 truncate">{user.name}</p>
            <p className="text-xs text-gray-500 truncate">{user.email}</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-gray-200" />
          {user.role === 'admin' && (
            <DropdownMenu.Item asChild>
              <Link to="/admin" className={item}><LayoutDashboard className="h-4 w-4" /> Store admin</Link>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item asChild>
            <Link to="/account" className={item}><User className="h-4 w-4" /> My account</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link to="/account/orders" className={item}><Package className="h-4 w-4" /> Orders</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link to="/account/wishlist" className={item}><Heart className="h-4 w-4" /> Wishlist</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-gray-200" />
          <DropdownMenu.Item onSelect={onLogout} className={item}>
            <LogOut className="h-4 w-4" /> Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};

const Header = () => {
  const { currentUser, logout } = useAuth();
  const { itemCount = 0 } = useCart();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let alive = true;
    api.get('/categories')
      .then(res => { if (alive && Array.isArray(res.data?.data)) setCategories(res.data.data); })
      .catch(() => { /* the menu just stays empty */ });
    return () => { alive = false; };
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/');
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 bg-white">
      <div className="page-wrap">
        <div className="flex h-16 items-center gap-3 lg:gap-6">
          <BrandLogo className="shrink-0" />

          <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
            <CategoriesMenu categories={categories} />
            {NAV_LINKS.map(link => (
              <NavLink key={link.to} to={link.to} className={navClass}>{link.label}</NavLink>
            ))}
          </nav>

          <div className="hidden md:block flex-1 max-w-md ml-auto">
            <SearchBarWithQuery className="w-full" placeholder="Search products and brands" />
          </div>

          <div className="ml-auto md:ml-0 flex items-center gap-1.5 sm:gap-2">
            <Link
              to={currentUser ? '/account/wishlist' : '/login'}
              state={currentUser ? undefined : { from: { pathname: '/account/wishlist' } }}
              aria-label="Wishlist"
              className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100"
            >
              <Heart className="h-5 w-5" />
            </Link>

            <Link
              to="/cart"
              aria-label={`Cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-gray-900 pl-3 pr-3.5 text-sm font-semibold text-white hover:bg-gray-800 transition-colors"
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
              <span className="hidden sm:inline">Cart</span>
              <span className="min-w-[1.25rem] rounded-full bg-primary-500 px-1.5 text-center text-xs leading-5 text-white">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            </Link>

            {currentUser ? (
              <AccountMenu user={currentUser} onLogout={handleLogout} />
            ) : (
              <Link to="/login" className="hidden md:inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-gray-900 hover:bg-gray-100">
                Sign in
              </Link>
            )}
          </div>
        </div>

        {/* Mobile: search under the logo row (the bottom bar has the rest) */}
        <div className="md:hidden pb-3">
          <MobileSearchBarWithQuery />
        </div>
      </div>
    </header>
  );
};

export default Header;
