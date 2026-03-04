import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, catchError, of, switchMap, throwError } from 'rxjs';
import { BillSummary } from '../shared/models/bill-summary.model';
import { Product } from '../shared/models/product.model';
import { ProductGroup } from '../shared/models/product-group.model';
import { SalesDetail } from '../shared/models/sales-detail.model';

type PbListResponse<T> = {
  items: T[];
  page?: number;
  perPage?: number;
  totalItems?: number;
  totalPages?: number;
};

export type BillViewRow = {
  id: string;
  thick: number;
  length: number;
  width: number;
  qty: number;
  cft: number;
  amount: number;
  billno: string;
  billdate: string;
  customer: string;
  rate: number;
};

@Injectable({ providedIn: 'root' })
export class PbService {
  private http = inject(HttpClient);
  private baseUrl = this.getBaseUrl();

  private getBaseUrl(): string {
    const win = window as Window & { __PB_URL__?: string };
    return win.__PB_URL__ || 'http://192.168.1.2:8090';
  }

  getMaxBillNo$(): Observable<number> {
    const params = new HttpParams().set('sort', '-billno').set('perPage', '1').set('page', '1');

    return this.http
      .get<PbListResponse<{ billno?: string }>>(`${this.baseUrl}/api/collections/salesummary/records`, { params })
      .pipe(
        map((res) => (res.items.length > 0 ? parseInt(res.items[0].billno ?? '0', 10) : 0)),
        catchError((err) => {
          console.error('Failed to fetch max billno:', err);
          return of(0);
        })
      );
  }

  createBillSummary(data: Omit<BillSummary, 'id'>): Observable<BillSummary> {
    return this.http.post<BillSummary>(`${this.baseUrl}/api/collections/salesummary/records`, data).pipe(
      catchError((err) => throwError(() => err))
    );
  }

  createSalesDetail(data: Omit<SalesDetail, 'id'>): Observable<SalesDetail> {
    const normalizeNumber = (value: unknown): number => {
      const num = Number(value);
      return Number.isFinite(num) ? num : 0;
    };

    const payload: Omit<SalesDetail, 'id'> = {
      ...data,
      length: normalizeNumber(data.length),
      width: normalizeNumber(data.width),
      thick: normalizeNumber(data.thick),
      cft: normalizeNumber(data.cft)
    };

    return this.http.post<SalesDetail>(`${this.baseUrl}/api/collections/salesdetail/records`, payload).pipe(
      catchError((err) => throwError(() => new Error(`Detail save failed: ${err.message}`)))
    );
  }

  deleteSalesDetail$(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/api/collections/salesdetail/records/${id}`).pipe(
      catchError((err) => throwError(() => new Error(`Detail delete failed: ${err.message}`)))
    );
  }

  getSalesDetailsByBillId$(billId: string, billNo?: string): Observable<SalesDetail[]> {
    const safeId = billId.replace(/'/g, "\\'");
    const safeBillNo = billNo?.replace(/'/g, "\\'");
    const filter = safeBillNo
      ? `(bill_id = '${safeId}' || bill_id = '${safeBillNo}')`
      : `bill_id = '${safeId}'`;
    const params = new HttpParams()
      .set('perPage', '500')
      .set('page', '1')
      .set('filter', filter);

    return this.http
      .get<PbListResponse<Record<string, unknown>>>(`${this.baseUrl}/api/collections/salesdetail/records`, { params })
      .pipe(
        map((res) =>
          res.items.map((item) => ({
            id: String(item['id'] ?? ''),
            bill_id: String(item['bill_id'] ?? ''),
            product_id: String(item['product_id'] ?? ''),
            product_name: String(item['product_name'] ?? ''),
            stock: Number(item['stock'] ?? 0),
            rate: Number(item['rate'] ?? 0),
            qty: Number(item['qty'] ?? 0),
            length: Number(item['length'] ?? 0),
            width: Number(item['width'] ?? 0),
            thick: Number(item['thick'] ?? 0),
            cft: Number(item['cft'] ?? 0),
            free_qty: Number(item['free_qty'] ?? 0),
            amount: Number(item['amount'] ?? 0)
          }))
        ),
        catchError((err) => {
          console.error('Failed to fetch sales details:', err);
          return of([]);
        })
      );
  }

  getBillViewByBillNo$(billNo: string): Observable<BillViewRow[]> {
    const safeBillNo = billNo.replace(/'/g, "\\'");
    const params = new HttpParams()
      .set('perPage', '500')
      .set('page', '1')
      .set('sort', 'rate,thick,length,width')
      .set('filter', `billno = '${safeBillNo}'`);

    return this.http
      .get<PbListResponse<Record<string, unknown>>>(`${this.baseUrl}/api/collections/bill_view/records`, { params })
      .pipe(
        map((res) =>
          res.items.map((item) => ({
            id: String(item['id'] ?? ''),
            thick: Number(item['thick'] ?? 0),
            length: Number(item['length'] ?? 0),
            width: Number(item['width'] ?? 0),
            qty: Number(item['qty'] ?? 0),
            cft: Number(item['cft'] ?? 0),
            amount: Number(item['amount'] ?? 0),
            billno: String(item['billno'] ?? ''),
            billdate: String(item['billdate'] ?? ''),
            customer: String(item['customer'] ?? ''),
            rate: Number(item['rate'] ?? 0)
          }))
        ),
        catchError((err) => {
          console.error('Failed to fetch bill view rows:', err);
          return of([]);
        })
      );
  }

  getSaleRegister$(): Observable<BillSummary[]> {
    const params = new HttpParams()
      .set('sort', '-billdate,-billno')
      .set('perPage', '200')
      .set('page', '1');

    return this.http
      .get<PbListResponse<Record<string, unknown>>>(`${this.baseUrl}/api/collections/salesummary/records`, { params })
      .pipe(
        map((res) => {
          const mapped = res.items.map((item) => ({
            id: String(item['id'] ?? ''),
            billno: String(item['billno'] ?? ''),
            billdate: String(item['billdate'] ?? ''),
            tab: (item['tab'] as BillSummary['tab']) ?? 'Sale Register',
            customer: String(item['customer'] ?? ''),
            total: Number(item['total'] ?? 0),
            created: String(item['created'] ?? ''),
            updated: String(item['updated'] ?? '')
          }));

          return mapped;
        }),
        catchError((err) => {
          console.error('Failed to fetch sale register:', err);
          return of([]);
        })
      );
  }

  updateBillSummary$(id: string, data: Omit<BillSummary, 'id'>): Observable<BillSummary> {
    return this.http.patch<BillSummary>(`${this.baseUrl}/api/collections/salesummary/records/${id}`, data).pipe(
      catchError((err) => throwError(() => new Error(`Register update failed: ${err.message}`)))
    );
  }

  deleteBillSummary$(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/api/collections/salesummary/records/${id}`).pipe(
      catchError((err) => throwError(() => new Error(`Register delete failed: ${err.message}`)))
    );
  }

  getProducts$(): Observable<Product[]> {
    return this.fetchProductsPage$(1, []).pipe(
      catchError((err) => {
        console.error('Failed to fetch products:', err);
        return of([]);
      })
    );
  }

  private fetchProductsPage$(page: number, acc: Product[]): Observable<Product[]> {
    const params = new HttpParams().set('sort', 'name').set('perPage', '500').set('page', String(page));
    return this.http
      .get<PbListResponse<Record<string, unknown>>>(`${this.baseUrl}/api/collections/products/records`, { params })
      .pipe(
        switchMap((res: PbListResponse<Record<string, unknown>>) => {
          const pageItems = res.items.map((item: Record<string, unknown>) => ({
            id: String(item['id'] ?? ''),
            name: String(item['name'] ?? ''),
            stock: Number(item['stock'] ?? 0),
            rate: Number(item['rate'] ?? 0),
            productgroup: String(item['productgroup'] ?? ''),
            barcode: String(item['barcode'] ?? '')
          }));

          const merged = [...acc, ...pageItems];
          const totalPages = Number(res.totalPages ?? page);
          const currentPage = Number(res.page ?? page);

          if (currentPage < totalPages) {
            return this.fetchProductsPage$(currentPage + 1, merged);
          }
          return of(merged);
        })
      );
  }

  createProduct$(data: Omit<Product, 'id'>): Observable<Product> {
    return this.http.post<Product>(`${this.baseUrl}/api/collections/products/records`, data).pipe(
      catchError((err) => throwError(() => new Error(`Product create failed: ${err.message}`)))
    );
  }

  updateProduct$(id: string, data: Omit<Product, 'id'>): Observable<Product> {
    return this.http.patch<Product>(`${this.baseUrl}/api/collections/products/records/${id}`, data).pipe(
      catchError((err) => throwError(() => new Error(`Product update failed: ${err.message}`)))
    );
  }

  deleteProduct$(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/api/collections/products/records/${id}`).pipe(
      catchError((err) => throwError(() => new Error(`Product delete failed: ${err.message}`)))
    );
  }

  getMaxProductGroupNo$(): Observable<number> {
    const params = new HttpParams().set('sort', '-groupno').set('perPage', '1').set('page', '1');

    return this.http
      .get<PbListResponse<{ groupno?: number | string }>>(`${this.baseUrl}/api/collections/productgroup/records`, { params })
      .pipe(
        map((res) => {
          const value = res.items.length > 0 ? Number(res.items[0].groupno ?? 0) : 0;
          return Number.isFinite(value) ? value : 0;
        }),
        catchError((err) => {
          console.error('Failed to fetch max groupno:', err);
          return of(0);
        })
      );
  }

  getProductGroups$(): Observable<ProductGroup[]> {
    const params = new HttpParams().set('sort', 'groupno').set('perPage', '500').set('page', '1');

    return this.http
      .get<PbListResponse<Record<string, unknown>>>(`${this.baseUrl}/api/collections/productgroup/records`, { params })
      .pipe(
        map((res) =>
          res.items.map((item) => ({
            id: String(item['id'] ?? ''),
            groupno: Number(item['groupno'] ?? 0),
            groupname: String(item['groupname'] ?? '')
          }))
        ),
        catchError((err) => {
          console.error('Failed to fetch product groups:', err);
          return of([]);
        })
      );
  }

  createProductGroup$(data: Omit<ProductGroup, 'id'>): Observable<ProductGroup> {
    return this.http.post<ProductGroup>(`${this.baseUrl}/api/collections/productgroup/records`, data).pipe(
      catchError((err) => throwError(() => err))
    );
  }

  updateProductGroup$(id: string, data: Omit<ProductGroup, 'id'>): Observable<ProductGroup> {
    return this.http.patch<ProductGroup>(`${this.baseUrl}/api/collections/productgroup/records/${id}`, data).pipe(
      catchError((err) => throwError(() => new Error(`Product group update failed: ${err.message}`)))
    );
  }

  deleteProductGroup$(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/api/collections/productgroup/records/${id}`).pipe(
      catchError((err) => throwError(() => new Error(`Product group delete failed: ${err.message}`)))
    );
  }
}
