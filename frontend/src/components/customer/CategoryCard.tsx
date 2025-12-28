import React from 'react'
import { Category } from '@/api/menu'

interface CategoryCardProps {
  category: Category
  isActive: boolean
  onClick: () => void
}

const CategoryCard: React.FC<CategoryCardProps> = ({ 
  category, 
  isActive, 
  onClick 
}) => {
  return (
    <button
      onClick={onClick}
      className={`
        flex-shrink-0 px-4 py-2 rounded-full font-medium text-sm
        transition-all duration-200 whitespace-nowrap
        ${isActive 
          ? 'bg-brand-primary text-white shadow-lg shadow-brand-primary/25' 
          : 'bg-tg-secondary-bg text-tg-text hover:bg-tg-secondary-bg/80'
        }
      `}
    >
      {category.name_uz}
    </button>
  )
}

export default CategoryCard

