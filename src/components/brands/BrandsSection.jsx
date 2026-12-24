import React from 'react';
import TileRow from '../ui/TileRow';

const BrandsSection = ({ brands, isLoading }) => (
  <TileRow
    title="Shop by brand"
    items={brands}
    isLoading={isLoading}
    hrefFor={b => `/brands/${b.slug}`}
    imageFor={b => b.picture || b.logo}
    actionTo="/brands"
    action="All brands"
    variant="brand"
    tone="tint"
  />
);

export default BrandsSection;
