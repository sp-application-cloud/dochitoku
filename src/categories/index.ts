import { mealCategory } from './meal';
import { productCategory } from './product';
import { purchaseCategory } from './purchase';
import { subscriptionCategory } from './subscription';
import { transportCategory } from './transport';
import { CategoryDef, CategoryId } from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const CATEGORIES: CategoryDef<any>[] = [
  productCategory,
  mealCategory,
  subscriptionCategory,
  transportCategory,
  purchaseCategory,
];

export function findCategory(id: string | undefined) {
  return CATEGORIES.find((c) => c.id === id) as CategoryDef<unknown> | undefined;
}

export type { CategoryId };
