import React from 'react';
import NotFoundState from '../ui/NotFoundState';

class ProductDetailErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ProductDetail Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      const status = this.state.error?.response?.status;
      return status === 404 || /404|not found/i.test(this.state.error?.message || '') ? (
        <NotFoundState
          title="We couldn't find that product"
          text="It may have sold out for good or been removed. Here are some other places to look."
          primary={{ to: '/products', label: 'Shop all products' }}
          secondary={{ to: '/categories', label: 'Browse categories' }}
        />
      ) : (
        <NotFoundState
          title="This product didn't load"
          text="Something went wrong on our side. Please try again in a moment."
          primary={{ to: '/products', label: 'Shop all products' }}
          secondary={{ to: '/', label: 'Go to homepage' }}
        />
      );
    }

    return this.props.children;
  }
}

export default ProductDetailErrorBoundary;
