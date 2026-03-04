import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { PbService } from '../../core/pb.service';
import { ProductGroup } from '../../shared/models/product-group.model';
import { Product } from '../../shared/models/product.model';

type ProductFormGroup = FormGroup<{
  name: FormControl<string>;
  stock: FormControl<number>;
  rate: FormControl<number>;
  productgroup: FormControl<string>;
  barcode: FormControl<string>;
}>;

type ProductFilterFormGroup = FormGroup<{
  name: FormControl<string>;
  barcode: FormControl<string>;
  group: FormControl<string>;
  stock: FormControl<string>;
  rate: FormControl<string>;
}>;

@Component({
  selector: 'app-product',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="card border-0 shadow-sm mt-0">
      <div class="card-body px-4 pt-2 pb-4">
        <h5 class="mb-2">Products</h5>

        <ul class="nav nav-pills mb-3">
          <li class="nav-item">
            <button type="button" class="nav-link" [class.active]="activeTab === 'listing'" (click)="setTab('listing')">
              Product Listing
            </button>
          </li>
          <li class="nav-item">
            <button type="button" class="nav-link" [class.active]="activeTab === 'crud'" (click)="setTab('crud')">
              Product CRUD
            </button>
          </li>
        </ul>

        <div *ngIf="activeTab === 'listing'" class="table-responsive border rounded-3">
          <div class="d-flex justify-content-between align-items-center gap-2 p-2 border-bottom bg-light-subtle flex-wrap">
            <div class="small text-body-secondary">
              Total: {{ productsSignal().length }} | Filtered: {{ filteredProducts().length }}
            </div>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-sm btn-outline-success" (click)="exportProductsXls()">Export XLS</button>
              <button type="button" class="btn btn-sm btn-outline-primary" (click)="triggerImportXls()">Import XLS</button>
            </div>
            <input #xlsInput type="file" accept=".xls,.xlsx" class="d-none" (change)="onImportXls($event)" />
          </div>

          <table class="table table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th role="button" (click)="sortBy('name')">Product {{ sortIndicator('name') }}</th>
                <th role="button" (click)="sortBy('barcode')">Barcode {{ sortIndicator('barcode') }}</th>
                <th role="button" (click)="sortBy('group')">Group {{ sortIndicator('group') }}</th>
                <th class="text-end" role="button" (click)="sortBy('stock')">Stock {{ sortIndicator('stock') }}</th>
                <th class="text-end" role="button" (click)="sortBy('rate')">Rate {{ sortIndicator('rate') }}</th>
                <th style="width: 190px;">Actions</th>
              </tr>
              <tr [formGroup]="filterForm">
                <th>
                  <input type="text" class="form-control form-control-sm" formControlName="name" placeholder="Search product" />
                </th>
                <th>
                  <input type="text" class="form-control form-control-sm" formControlName="barcode" placeholder="Search barcode" />
                </th>
                <th>
                  <input type="text" class="form-control form-control-sm" formControlName="group" placeholder="Search group" />
                </th>
                <th>
                  <input type="text" class="form-control form-control-sm text-end" formControlName="stock" placeholder="Stock" />
                </th>
                <th>
                  <input type="text" class="form-control form-control-sm text-end" formControlName="rate" placeholder="Rate" />
                </th>
                <th>
                  <button type="button" class="btn btn-sm btn-light border w-100" (click)="clearFilters()">Clear</button>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let p of pagedProducts()">
                <td>{{ p.name }}</td>
                <td>{{ p.barcode || '-' }}</td>
                <td>{{ getGroupName(p.productgroup) }}</td>
                <td class="text-end">{{ p.stock }}</td>
                <td class="text-end">{{ p.rate | currency:'INR':'symbol':'1.0-2' }}</td>
                <td>
                  <button type="button" class="btn btn-sm btn-outline-primary me-2" (click)="startEditProduct(p)">Edit</button>
                  <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteProduct(p)">Delete</button>
                </td>
              </tr>
              <tr *ngIf="pagedProducts().length === 0">
                <td colspan="6" class="text-center text-body-secondary py-4">No products found.</td>
              </tr>
            </tbody>
          </table>

          <div class="d-flex justify-content-between align-items-center p-2 border-top bg-light-subtle flex-wrap gap-2">
            <div class="small text-body-secondary">
              Page {{ currentPage }} of {{ totalPages() }} | Showing {{ pagedProducts().length }} rows
            </div>
            <div class="d-flex align-items-center gap-2">
              <label class="small mb-0">Rows</label>
              <select class="form-select form-select-sm" style="width: 80px;" [value]="pageSize" (change)="onPageSizeChange($event)">
                <option [value]="10">10</option>
                <option [value]="25">25</option>
                <option [value]="50">50</option>
                <option [value]="100">100</option>
              </select>
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="prevPage()" [disabled]="currentPage <= 1">Prev</button>
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="nextPage()" [disabled]="currentPage >= totalPages()">Next</button>
            </div>
          </div>
        </div>

        <form *ngIf="activeTab === 'crud'" [formGroup]="productForm" (ngSubmit)="saveProduct()" novalidate class="row g-3">
          <div class="col-md-4">
            <label class="form-label fw-semibold">Product Name *</label>
            <input
              type="text"
              class="form-control"
              formControlName="name"
              [class.is-invalid]="productForm.controls.name.invalid && productForm.controls.name.touched"
              placeholder="e.g. Paracetamol 500mg"
            />
            <div class="invalid-feedback">Product name is required.</div>
          </div>
          <div class="col-md-2">
            <label class="form-label fw-semibold">Barcode</label>
            <input type="text" class="form-control" formControlName="barcode" placeholder="e.g. 890123..." />
          </div>
          <div class="col-md-3">
            <label class="form-label fw-semibold">Product Group *</label>
            <select class="form-select" formControlName="productgroup">
              <option value="">Select Group</option>
              <option *ngFor="let g of groupsSignal()" [value]="g.id">{{ g.groupname }} ({{ g.groupno }})</option>
            </select>
          </div>
          <div class="col-md-1">
            <label class="form-label fw-semibold">Stock *</label>
            <input type="number" min="0" class="form-control" formControlName="stock" />
          </div>
          <div class="col-md-1">
            <label class="form-label fw-semibold">Rate *</label>
            <input type="number" min="0" step="0.01" class="form-control" formControlName="rate" />
          </div>
          <div class="col-md-1 d-flex align-items-end gap-2">
            <button type="submit" class="btn btn-primary w-100">{{ editingProductId ? 'Update' : 'Add' }}</button>
            <button *ngIf="editingProductId" type="button" class="btn btn-light border" (click)="cancelEditProduct()">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [
    `
      .table > :not(caption) > * > * {
        padding-top: 0.3rem;
        padding-bottom: 0.3rem;
        line-height: 1.15;
      }
    `
  ]
})
export class ProductComponent implements OnInit {
  private pbService = inject(PbService);
  @ViewChild('xlsInput') xlsInput?: ElementRef<HTMLInputElement>;

  activeTab: 'listing' | 'crud' = 'listing';
  editingProductId: string | null = null;
  productsSignal = signal<Product[]>([]);
  groupsSignal = signal<ProductGroup[]>([]);

  currentPage = 1;
  pageSize = 10;
  sortColumn: 'name' | 'barcode' | 'group' | 'stock' | 'rate' = 'name';
  sortDirection: 'asc' | 'desc' = 'asc';

  productForm: ProductFormGroup = new FormGroup({
    name: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    stock: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    rate: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    productgroup: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    barcode: new FormControl<string>('', { nonNullable: true })
  });

  filterForm: ProductFilterFormGroup = new FormGroup({
    name: new FormControl<string>('', { nonNullable: true }),
    barcode: new FormControl<string>('', { nonNullable: true }),
    group: new FormControl<string>('', { nonNullable: true }),
    stock: new FormControl<string>('', { nonNullable: true }),
    rate: new FormControl<string>('', { nonNullable: true })
  });

  ngOnInit(): void {
    this.loadProducts();
    this.loadGroups();
    this.filterForm.valueChanges.subscribe(() => {
      this.currentPage = 1;
      this.ensurePageInRange();
    });
  }

  setTab(tab: 'listing' | 'crud'): void {
    this.activeTab = tab;
  }

  loadProducts(): void {
    this.pbService.getProducts$().subscribe((products) => {
      this.productsSignal.set(products);
      this.ensurePageInRange();
    });
  }

  loadGroups(): void {
    this.pbService.getProductGroups$().subscribe((groups) => {
      this.groupsSignal.set(groups);
    });
  }

  saveProduct(): void {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const payload: Omit<Product, 'id'> = this.productForm.getRawValue();
    const request$ = this.editingProductId
      ? this.pbService.updateProduct$(this.editingProductId, payload)
      : this.pbService.createProduct$(payload);

    request$.subscribe({
      next: () => {
        this.cancelEditProduct();
        this.loadProducts();
        this.activeTab = 'listing';
      },
      error: (err: Error) => {
        alert(err.message);
      }
    });
  }

  startEditProduct(product: Product): void {
    this.editingProductId = product.id;
    this.productForm.setValue({
      name: product.name,
      stock: product.stock,
      rate: product.rate,
      productgroup: product.productgroup ?? '',
      barcode: product.barcode ?? ''
    });
    this.activeTab = 'crud';
  }

  cancelEditProduct(): void {
    this.editingProductId = null;
    this.productForm.reset({
      name: '',
      stock: 0,
      rate: 0,
      productgroup: '',
      barcode: ''
    });
  }

  deleteProduct(product: Product): void {
    if (!confirm(`Delete product "${product.name}"?`)) {
      return;
    }

    this.pbService.deleteProduct$(product.id).subscribe({
      next: () => {
        if (this.editingProductId === product.id) {
          this.cancelEditProduct();
        }
        this.loadProducts();
      },
      error: (err: Error) => {
        alert(err.message);
      }
    });
  }

  exportProductsXls(): void {
    import('xlsx').then((XLSX) => {
      const filtered = this.filteredProducts();
      const rows = filtered.map((p, idx) => ({
        count: idx + 1,
        id: p.id,
        name: p.name,
        barcode: p.barcode ?? '',
        productgroup: p.productgroup ?? '',
        productgroupname: this.getGroupName(p.productgroup),
        stock: p.stock,
        rate: p.rate
      }));
      const sheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Products');
      const summarySheet = XLSX.utils.json_to_sheet([
        { metric: 'total_records', value: this.productsSignal().length },
        { metric: 'filtered_records', value: filtered.length },
        { metric: 'exported_at', value: new Date().toISOString() }
      ]);
      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');
      XLSX.writeFile(workbook, 'products.xlsx');
    });
  }

  triggerImportXls(): void {
    this.xlsInput?.nativeElement.click();
  }

  onImportXls(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      import('xlsx').then((XLSX) => {
        const data = reader.result;
        if (!(data instanceof ArrayBuffer)) return;

        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

        const rows = rawRows
          .map((row) => ({
            id: String(row['id'] ?? row['Id'] ?? '').trim(),
            name: String(row['name'] ?? row['Name'] ?? row['product'] ?? row['Product'] ?? '').trim(),
            barcode: String(row['barcode'] ?? row['Barcode'] ?? '').trim(),
            productgroup: String(row['productgroup'] ?? row['ProductGroup'] ?? '').trim(),
            productgroupname: String(row['productgroupname'] ?? row['ProductGroupName'] ?? '').trim(),
            stock: Number(row['stock'] ?? row['Stock'] ?? 0),
            rate: Number(row['rate'] ?? row['Rate'] ?? 0)
          }))
          .filter((row) => row.name.length > 0);

        if (rows.length === 0) {
          alert('No valid rows found. Expected columns: product/name, productgroup, productgroupname, barcode, stock, rate (optional id).');
          input.value = '';
          return;
        }

        const currentProducts = this.productsSignal();
        const requests = rows.map((row) => {
          const existingById = row.id ? currentProducts.find((p) => p.id === row.id) : undefined;
          const existingByName = currentProducts.find((p) => p.name.toLowerCase() === row.name.toLowerCase());
          const existing = existingById ?? existingByName;

          return this.resolveProductGroupId$(row.productgroup, row.productgroupname).pipe(
            switchMap((groupId) => {
              const payload: Omit<Product, 'id'> = {
                name: row.name,
                stock: row.stock,
                rate: row.rate,
                productgroup: groupId,
                barcode: row.barcode
              };

              if (existing) {
                return this.pbService.updateProduct$(existing.id, payload);
              }
              return this.pbService.createProduct$(payload);
            })
          );
        });

        (requests.length > 0 ? forkJoin(requests) : of([])).subscribe({
          next: () => {
            this.loadProducts();
            this.loadGroups();
            alert(`Imported ${rows.length} products successfully.`);
            input.value = '';
          },
          error: (err: Error) => {
            alert(`Import failed: ${err.message}`);
            input.value = '';
          }
        });
      });
    };
    reader.readAsArrayBuffer(file);
  }

  private resolveProductGroupId$(rawGroupId: string, rawGroupName: string): Observable<string> {
    const groupId = rawGroupId.trim();
    const groupName = rawGroupName.trim();
    const currentGroups = this.groupsSignal();

    if (groupId) {
      const byId = currentGroups.find((g) => g.id === groupId);
      if (byId) return of(byId.id);

      const byNameFromGroupId = currentGroups.find((g) => g.groupname.toLowerCase() === groupId.toLowerCase());
      if (byNameFromGroupId) return of(byNameFromGroupId.id);
    }

    if (groupName) {
      const byName = currentGroups.find((g) => g.groupname.toLowerCase() === groupName.toLowerCase());
      if (byName) return of(byName.id);

      return this.pbService.getMaxProductGroupNo$().pipe(
        switchMap((maxNo) =>
          this.pbService.createProductGroup$({
            groupno: (maxNo || 0) + 1,
            groupname: groupName
          })
        ),
        map((created) => {
          this.groupsSignal.set([...this.groupsSignal(), created]);
          return created.id;
        }),
        catchError(() =>
          this.pbService.getProductGroups$().pipe(
            map((groups) => {
              this.groupsSignal.set(groups);
              return groups.find((g) => g.groupname.toLowerCase() === groupName.toLowerCase())?.id ?? '';
            })
          )
        )
      );
    }

    return of('');
  }

  getGroupName(groupId?: string): string {
    if (!groupId) return '-';
    return this.groupsSignal().find((g) => g.id === groupId)?.groupname ?? groupId;
  }

  clearFilters(): void {
    this.filterForm.reset({
      name: '',
      barcode: '',
      group: '',
      stock: '',
      rate: ''
    });
    this.currentPage = 1;
  }

  sortBy(column: 'name' | 'barcode' | 'group' | 'stock' | 'rate'): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.currentPage = 1;
  }

  sortIndicator(column: 'name' | 'barcode' | 'group' | 'stock' | 'rate'): string {
    if (this.sortColumn !== column) return '';
    return this.sortDirection === 'asc' ? '?' : '?';
  }

  filteredProducts(): Product[] {
    const filters = this.filterForm.getRawValue();
    const nameQ = filters.name.trim().toLowerCase();
    const barcodeQ = filters.barcode.trim().toLowerCase();
    const groupQ = filters.group.trim().toLowerCase();
    const stockQ = filters.stock.trim().toLowerCase();
    const rateQ = filters.rate.trim().toLowerCase();

    return this.productsSignal().filter((p) => {
      const groupName = this.getGroupName(p.productgroup).toLowerCase();
      const stockText = String(p.stock).toLowerCase();
      const rateText = String(p.rate).toLowerCase();
      if (nameQ && !p.name.toLowerCase().includes(nameQ)) return false;
      if (barcodeQ && !(p.barcode ?? '').toLowerCase().includes(barcodeQ)) return false;
      if (groupQ && !groupName.includes(groupQ)) return false;
      if (stockQ && !stockText.includes(stockQ)) return false;
      if (rateQ && !rateText.includes(rateQ)) return false;
      return true;
    });
  }

  sortedProducts(): Product[] {
    const items = [...this.filteredProducts()];
    const dir = this.sortDirection === 'asc' ? 1 : -1;
    return items.sort((a, b) => {
      switch (this.sortColumn) {
        case 'stock':
          return (a.stock - b.stock) * dir;
        case 'rate':
          return (a.rate - b.rate) * dir;
        case 'group':
          return this.getGroupName(a.productgroup).localeCompare(this.getGroupName(b.productgroup)) * dir;
        case 'barcode':
          return (a.barcode ?? '').localeCompare(b.barcode ?? '') * dir;
        case 'name':
        default:
          return a.name.localeCompare(b.name) * dir;
      }
    });
  }

  pagedProducts(): Product[] {
    const sorted = this.sortedProducts();
    const start = (this.currentPage - 1) * this.pageSize;
    return sorted.slice(start, start + this.pageSize);
  }

  totalPages(): number {
    const total = this.filteredProducts().length;
    return Math.max(1, Math.ceil(total / this.pageSize));
  }

  prevPage(): void {
    if (this.currentPage > 1) this.currentPage -= 1;
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages()) this.currentPage += 1;
  }

  onPageSizeChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    this.pageSize = Number.isFinite(value) && value > 0 ? value : 10;
    this.currentPage = 1;
    this.ensurePageInRange();
  }

  private ensurePageInRange(): void {
    const pages = this.totalPages();
    if (this.currentPage > pages) this.currentPage = pages;
    if (this.currentPage < 1) this.currentPage = 1;
  }
}
