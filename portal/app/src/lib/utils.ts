// Standard shadcn composition utilities. Upstream Card and MIT notices are retained.
import {clsx,type ClassValue} from 'clsx';
import {twMerge} from 'tailwind-merge';
export const cn=(...inputs:ClassValue[])=>twMerge(clsx(inputs));
export type WithElementRef<T,U extends HTMLElement=HTMLElement>=T&{ref?:U|null};
