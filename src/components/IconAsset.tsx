import React from 'react';

interface IconAssetProps {
  name: string;
  alt?: string;
  className?: string;
}

export const IconAsset: React.FC<IconAssetProps> = ({ name, alt = '', className = 'w-5 h-5' }) => {
  return (
    <img
      src={`${import.meta.env.BASE_URL}icons/${name}`}
      alt={alt}
      className={`shrink-0 select-none object-contain ${className}`}
      draggable={false}
    />
  );
};
