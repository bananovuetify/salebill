export type BillTab = 'Sale Register' | 'Sale Bill';

export interface BillSummary {
  id?: string;
  billno: string;
  billdate: string; // YYYY-MM-DD
  tab?: BillTab;
  customer: string;
  total: number;
  created?: string;
  updated?: string;
}
