import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ArrowRight, ChevronDown, ChevronRight, Heart, LayoutDashboard, LayoutGrid, LogOut,
  Menu, Package, ShoppingBag, Truck, User, X
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import api from '../../services/api';
import { formatMoney, flatShipping } from '../../config/brand';
import SearchBarWithQuery from '../ui/SearchBarWithQuery';
import MobileSearchBarWithQuery from '../ui/MobileSearchBarWithQuery';
import BrandLogo from './BrandLogo';

const NAV_LINKS = [
  { to: '/products', label: 'Shop all' },
  { to: '/brands', label: 'Brands' },
  { to: '/flash-deals', label: 'Deals' },
  { to: '/videos', label: 'Videos' }
];

const topLevel = (categories) => categories.filter(c => !c.parentId || c.level === 0);

const deliveryNote = flatShipping > 0
  ? `Pay on delivery · ${formatMoney(flatShipping)} flat delivery`
  : 'Pay on delivery';

// Mega menu: top-level categories on the left, the hovered one's
// sub-categories and a "shop all" link on the right
const CategoriesMenu = ({ categories }) => {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const ref = useRef(null);
  const location = useLocation();
  const top = topLevel(categories);
  const active = top.find(c => c._id === activeId) || top[0];

  useEffect(() => setOpen(false), [location.pathname, location.search]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div ref={ref} className="static">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls="categories-menu"
        className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors ${
          open ? 'bg-primary-500 text-white' : 'bg-primary-50 text-primary-600 hover:bg-primary-100'
        }`}
      >
        <LayoutGrid className="h-4 w-4" />
        All categories
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div id="categories-menu" className="absolute inset-x-0 top-full z-50 border-y border-gray-200 bg-white shadow-lg">
          <div className="page-wrap grid min-h-[300px] grid-cols-12 gap-8 py-6">
            {top.length === 0 ? (
              <p className="col-span-12 self-center text-sm text-gray-500">Categories will appear here once the store adds them.</p>
            ) : (
              <>
                <ul className="col-span-4 xl:col-span-3 space-y-0.5 border-r border-gray-200 pr-4">
                  {top.map(cat => (
                    <li key={cat._id}>
                      <Link
                        to={`/category/${cat.slug}`}
                        onMouseEnter={() => setActiveId(cat._id)}
                        onFocus={() => setActiveId(cat._id)}
                        className={`flex items-center justify-between rounded-lg px-3 h-10 text-sm font-medium transition-colors ${
                          active?._id === cat._id ? 'bg-primary-50 text-primary-600' : 'text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {cat.name}
                        {cat.children?.length > 0 && <ChevronRight className="h-4 w-4 opacity-60" />}
                      </Link>
                    </li>
                  ))}
                </ul>
                {active && (
                  <div className="col-span-8 xl:col-span-9 grid grid-cols-3 gap-8">
                    <div className="col-span-2">
                      <p className="font-heading text-lg font-bold text-gray-900">{active.name}</p>
                      {active.children?.length > 0 ? (
                        <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5">
                          {active.children.map(child => (
                            <li key={child._id}>
                              <Link to={`/category/${child.slug}`} className="text-sm text-gray-600 hover:text-primary-600">{child.name}</Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-gray-500">{active.description || `Everything in ${active.name}.`}</p>
                      )}
                      <Link to={`/category/${active.slug}`} className="btn-link mt-6">
                        Shop all {active.name} <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                    <Link to={`/category/${active.slug}`} className="group relative overflow-hidden rounded-card bg-gray-50">
                      {active.image ? (
                        <img src={active.image} alt="" className="h-full w-full object-contain p-6 transition-transform duration-300 group-hover:scale-105" />
                      ) : (
                        <span className="flex h-full items-center justify-center font-heading text-5xl font-bold text-primary-200">{active.name.charAt(0)}</span>
                      )}
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="border-t border-gray-200">
            <div className="page-wrap flex h-12 items-center">
              <Link to="/categories" className="btn-link">Browse all categories <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const AccountMenu = ({ user, onLogout }) => {
  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();
  const item = 'flex items-center gap-2.5 rounded-md px-2.5 h-9 text-sm text-gray-700 outline-none cursor-pointer data-[highlighted]:bg-primary-50 data-[highlighted]:text-primary-600';
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" aria-label="Account menu" className="inline-flex h-10 items-center gap-2 rounded-lg pl-1 pr-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary-50 text-sm font-bold text-primary-600">{initial}</span>
          <span className="hidden max-w-[7rem] truncate xl:inline">{user.name?.split(' ')[0]}</span>
          <ChevronDown className="hidden h-4 w-4 text-gray-400 xl:inline" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className="z-[60] w-60 rounded-card border border-gray-200 bg-white p-1.5 shadow-lg">
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-semibold text-gray-900">{user.name}</p>
            <p className="truncate text-xs text-gray-500">{user.email}</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-gray-200" />
          {user.role === 'admin' && (
            <DropdownMenu.Item asChild>
              <Link to="/admin" className={item}><LayoutDashboard className="h-4 w-4" /> Store admin</Link>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item asChild><Link to="/account" className={item}><User className="h-4 w-4" /> My account</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild><Link to="/account/orders" className={item}><Package className="h-4 w-4" /> Orders</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild><Link to="/account/wishlist" className={item}><Heart className="h-4 w-4" /> Wishlist</Link></DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-gray-200" />
          <DropdownMenu.Item onSelect={onLogout} className={item}><LogOut className="h-4 w-4" /> Sign out</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};

// Phone and tablet menu: a drawer with account, links and categories
const MobileMenu = ({ open, onOpenChange, categories, user, onLogout }) => {
  const location = useLocation();
  useEffect(() => { onOpenChange(false); }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = topLevel(categories);
  const row = 'flex items-center justify-between rounded-lg px-3 h-12 text-[15px] font-medium text-gray-800 hover:bg-gray-50';

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-gray-900/50" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-[71] flex w-[88%] max-w-sm flex-col bg-white shadow-2xl focus:outline-none" aria-describedby={undefined}>
          <div className="flex h-16 items-center justify-between border-b border-gray-200 px-4">
            <Dialog.Title asChild><div><BrandLogo size="sm" /></div></Dialog.Title>
            <Dialog.Close className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100" aria-label="Close menu">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-4">
            {user ? (
              <div className="mb-4 flex items-center gap-3 rounded-card bg-gray-50 p-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary-500 font-bold text-white">{(user.name || '?').charAt(0).toUpperCase()}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">{user.name}</p>
                  <Link to="/account" className="text-sm text-primary-600">My account</Link>
                </div>
              </div>
            ) : (
              <div className="mb-4 grid grid-cols-2 gap-2">
                <Link to="/login" className="btn-primary">Sign in</Link>
                <Link to="/signup" className="btn-outline">Create account</Link>
              </div>
            )}

            <nav aria-label="Main" className="space-y-0.5">
              {NAV_LINKS.map(link => (
                <Link key={link.to} to={link.to} className={row}>{link.label}<ChevronRight className="h-4 w-4 text-gray-400" /></Link>
              ))}
            </nav>

            {top.length > 0 && (
              <>
                <p className="mt-6 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-gray-500">Categories</p>
                <ul className="mt-2 space-y-0.5">
                  {top.map(cat => (
                    <li key={cat._id}>
                      {cat.children?.length > 0 ? (
                        <details className="group">
                          <summary className={`${row} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                            {cat.name}
                            <ChevronDown className="h-4 w-4 text-gray-400 transition-transform group-open:rotate-180" />
                          </summary>
                          <ul className="mb-2 ml-3 border-l border-gray-200 pl-3">
                            <li><Link to={`/category/${cat.slug}`} className="block py-2 text-sm font-semibold text-primary-600">All {cat.name}</Link></li>
                            {cat.children.map(child => (
                              <li key={child._id}><Link to={`/category/${child.slug}`} className="block py-2 text-sm text-gray-600">{child.name}</Link></li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <Link to={`/category/${cat.slug}`} className={row}>{cat.name}<ChevronRight className="h-4 w-4 text-gray-400" /></Link>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="border-t border-gray-200 p-4 text-sm text-gray-500">
            <p className="flex items-center gap-2"><Truck className="h-4 w-4 text-secondary-600" /> {deliveryNote}</p>
            {user && (
              <button type="button" onClick={onLogout} className="mt-3 inline-flex items-center gap-2 font-medium text-gray-700">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

const Header = () => {
  const { currentUser, logout } = useAuth();
  const { itemCount = 0 } = useCart();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    api.get('/categories')
      .then(res => { if (alive && Array.isArray(res.data?.data)) setCategories(res.data.data); })
      .catch(() => { /* menus just show no categories */ });
    return () => { alive = false; };
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    try { await logout(); } finally { navigate('/'); }
  };

  const navClass = ({ isActive }) =>
    `inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
      isActive ? 'text-primary-600' : 'text-gray-700 hover:text-primary-600'
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 bg-white">
      <div className="relative">
        <div className="page-wrap">
          <div className="flex h-16 items-center gap-2 sm:gap-4 lg:h-[72px] lg:gap-8">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <BrandLogo className="shrink-0" />

            <div className="hidden flex-1 md:block lg:max-w-2xl">
              <SearchBarWithQuery className="w-full" placeholder="Search for products, brands and more" />
            </div>

            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <Link
                to={currentUser ? '/account/wishlist' : '/login'}
                state={currentUser ? undefined : { from: { pathname: '/account/wishlist' } }}
                aria-label="Wishlist"
                className="hidden h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100 sm:inline-flex"
              >
                <Heart className="h-5 w-5" />
                <span className="hidden xl:inline">Wishlist</span>
              </Link>

              {currentUser ? (
                <AccountMenu user={currentUser} onLogout={handleLogout} />
              ) : (
                <Link to="/login" className="hidden h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100 md:inline-flex">
                  <User className="h-5 w-5" /> Sign in
                </Link>
              )}

              <Link
                to="/cart"
                aria-label={`Cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary-500 pl-3 pr-3 text-sm font-semibold text-white transition-colors hover:bg-primary-600"
              >
                <ShoppingBag className="h-[18px] w-[18px]" />
                <span className="hidden sm:inline">Cart</span>
                <span className="min-w-[1.375rem] rounded-full bg-white px-1.5 text-center text-xs font-bold leading-[1.375rem] text-primary-600">
                  {itemCount > 99 ? '99+' : itemCount}
                </span>
              </Link>
            </div>
          </div>

          <div className="pb-3 md:hidden">
            <MobileSearchBarWithQuery />
          </div>
        </div>

        {/* Second row (desktop): categories, main links and the delivery promise */}
        <div className="hidden border-t border-gray-100 lg:block">
          <div className="page-wrap flex h-12 items-center gap-2">
            <CategoriesMenu categories={categories} />
            <nav aria-label="Main" className="ml-2 flex items-center">
              {NAV_LINKS.map(link => (
                <NavLink key={link.to} to={link.to} className={navClass}>{link.label}</NavLink>
              ))}
            </nav>
            <p className="ml-auto flex items-center gap-2 text-sm text-gray-500">
              <Truck className="h-4 w-4 text-secondary-600" /> {deliveryNote}
            </p>
          </div>
        </div>
      </div>

      <MobileMenu open={menuOpen} onOpenChange={setMenuOpen} categories={categories} user={currentUser} onLogout={handleLogout} />
    </header>
  );
};

export default Header;
