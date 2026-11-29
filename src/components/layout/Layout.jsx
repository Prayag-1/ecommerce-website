import React from 'react';
import SuspenseOutlet from './SuspenseOutlet';
import RouteSeo from '../seo/RouteSeo';
import Header from './Header';
import Footer from './Footer';
import BottomNavigation from './BottomNavigation';
import { ChatWidget } from '../ui/ChatWidget';

const Layout = () => {
  return (
    <div className="flex flex-col min-h-screen">
      <RouteSeo />
      <Header />
      <main className="flex-grow flex flex-col -mt-0 pb-16 md:pb-0">
        <SuspenseOutlet />
      </main>
      <Footer />
      <BottomNavigation />
      <ChatWidget />
    </div>
  );
};

export default Layout;
