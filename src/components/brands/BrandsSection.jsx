import React from 'react';
import TileRow from '../ui/TileRow';

const BrandsSection = ({ brands, isLoading }) => (
  <TileRow
    title="Brands we carry"
    items={brands}
    isLoading={isLoading}
    hrefFor={b => `/brands/${b.slug}`}
    imageFor={b => b.picture || b.logo}
    actionTo="/brands"
    action="All brands"
  />
);

export default BrandsSection;
