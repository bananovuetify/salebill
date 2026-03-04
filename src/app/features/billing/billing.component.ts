import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, catchError, forkJoin, of, switchMap, throwError } from 'rxjs';
import { PbService } from '../../core/pb.service';
import { ProductLineComponent } from '../../shared/components/product-line.component';
import { BillSummary } from '../../shared/models/bill-summary.model';
import { Product } from '../../shared/models/product.model';
import { SalesDetail } from '../../shared/models/sales-detail.model';

type ProductLineFormGroup = FormGroup<{
  productId: FormControl<string>;
  stock: FormControl<number>;
  rate: FormControl<number>;
  qty: FormControl<number>;
  freeQty: FormControl<number>;
}>;

type ProductFormGroup = FormGroup<{
  name: FormControl<string>;
  stock: FormControl<number>;
  rate: FormControl<number>;
}>;

type PrintPageSize = 'A4' | 'A5' | 'A3';
type PrintableBillLine = {
  productName: string;
  stock: number;
  rate: number;
  qty: number;
  freeQty: number;
  amount: number;
};
type PrintableBill = {
  billno: string;
  billdate: string;
  customer: string;
  lines: PrintableBillLine[];
  total: number;
};

@Component({
  selector: 'app-billing',
  standalone: true,
  imports: [ProductLineComponent, CommonModule, ReactiveFormsModule],
  template: `
    <div class="billing-shell">
      <ul class="nav nav-pills billing-tabs mb-4 p-1 rounded-3">
        <li class="nav-item">
          <button
            class="nav-link"
            [class.active]="activeTab === 'sales_register'"
            type="button"
            (click)="setTab('sales_register')"
          >
            Sale Register
          </button>
        </li>
        <li class="nav-item">
          <button class="nav-link" [class.active]="activeTab === 'sale_bill'" type="button" (click)="setTab('sale_bill')">
            Sale Bill
          </button>
        </li>
        <li class="nav-item">
          <button
            class="nav-link"
            [class.active]="activeTab === 'products'"
            type="button"
            (click)="setTab('products')"
          >
            Products CRUD
          </button>
        </li>
      </ul>

      <form
        *ngIf="activeTab === 'sales_register'"
        [formGroup]="registerForm"
        (ngSubmit)="onSaveRegister()"
        (keydown.enter)="onEnterAsTab($event)"
        novalidate
      >
      </form>

      <div *ngIf="activeTab === 'sales_register'" class="card billing-card border-0 shadow-sm mt-3">
        <div class="card-body p-0">
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Bill No#</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th class="text-end">Total Amt</th>
                  <th style="width: 320px;">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of saleRegisterSignal()">
                  <td>{{ item.billno }}</td>
                  <td>{{ item.billdate }}</td>
                  <td>{{ item.customer }}</td>
                  <td class="text-end">{{ item.total | currency:'INR':'symbol':'1.0-2' }}</td>
                  <td>
                    <button type="button" class="btn btn-sm btn-outline-primary me-2" (click)="editRegister(item)">Edit</button>
                    <button type="button" class="btn btn-sm btn-outline-danger me-2" (click)="deleteRegister(item)">Delete</button>
                    <button type="button" class="btn btn-sm btn-outline-secondary me-2" (click)="printRegister(item)">Print</button>
                    <button type="button" class="btn btn-sm btn-outline-dark" (click)="exportRegisterPdf(item)">Export PDF</button>
                  </td>
                </tr>
                <tr *ngIf="saleRegisterSignal().length === 0">
                  <td colspan="5" class="text-center text-body-secondary py-4">No sale register records found.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <form
        *ngIf="activeTab === 'sale_bill'"
        [formGroup]="billForm"
        (ngSubmit)="onSaveBill()"
        (keydown.enter)="onEnterAsTab($event)"
        novalidate
      >
        <div class="card billing-card border-0 shadow-sm">
          <div class="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <h5 class="mb-0">Sale Bill</h5>
              <small class="text-body-secondary">Create and save invoice details</small>
            </div>
            <span class="badge text-bg-light border">Lines: {{ productLines.length }}</span>
          </div>
          <div class="card-body p-4">
            <div class="row g-3 mb-4 flex-nowrap">
              <div class="col-2">
                <div class="d-flex align-items-center gap-2">
                  <label class="form-label fw-semibold mb-0 text-nowrap">Bill No.</label>
                  <div class="input-group input-group-sm">
                    <span class="input-group-text">#</span>
                    <input type="text" class="form-control" formControlName="billno" readonly />
                  </div>
                </div>
              </div>
              <div class="col-3">
                <div class="d-flex align-items-center gap-2">
                  <label class="form-label fw-semibold mb-0 text-nowrap">Date</label>
                  <input type="date" class="form-control form-control-sm" formControlName="billdate" />
                </div>
              </div>
              <div class="col-7">
                <div class="d-flex align-items-center gap-2">
                  <label class="form-label fw-semibold mb-0 text-nowrap">Customer *</label>
                  <div class="w-100">
                    <input
                      type="text"
                      class="form-control form-control-sm"
                      formControlName="customer"
                      [class.is-invalid]="billForm.controls.customer.invalid && billForm.controls.customer.touched"
                      placeholder="Enter customer name"
                      required
                    />
                    <div class="invalid-feedback">Customer name is required.</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="table-wrap border rounded-3 mb-4">
              <div formArrayName="productLines" class="table-responsive">
                <table class="table align-middle mb-0 sale-bill-table">
                  <colgroup>
                    <col style="width: 6%;" />
                    <col style="width: 30%;" />
                    <col style="width: 10%;" />
                    <col style="width: 12%;" />
                    <col style="width: 10%;" />
                    <col style="width: 10%;" />
                    <col style="width: 14%;" />
                    <col style="width: 10%;" />
                  </colgroup>
                  <thead class="table-light">
                    <tr>
                      <th class="text-center">Sr</th>
                      <th>Product</th>
                      <th class="text-center">Stock</th>
                      <th class="text-center">Rate</th>
                      <th class="text-center">Qty</th>
                      <th class="text-center">Free</th>
                      <th class="text-end">Amount</th>
                      <th class="text-center"></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let line of productLines.controls; let i = index">
                      <app-product-line
                        [srNo]="i + 1"
                        [lineForm]="line"
                        [products]="productsSignal"
                        (remove)="removeProductLine(i)"
                      />
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div class="row g-3 align-items-center">
              <div class="col-lg-6">
                <button
                  type="button"
                  class="btn btn-outline-success btn-sm me-2"
                  data-add-line-button="true"
                  (click)="addProductLine()"
                >
                  + Add Product Line
                </button>
                <button type="button" class="btn btn-outline-danger btn-sm" (click)="onClear()">Clear All</button>
              </div>
              <div class="col-lg-6">
                <div class="summary-box p-3 rounded-3">
                  <div class="d-flex justify-content-between text-body-secondary mb-1">
                    <span>Sub Total</span>
                    <span>{{ totalAmount() | currency:'INR':'symbol':'1.0-2' }}</span>
                  </div>
                  <div class="d-flex justify-content-between fw-bold fs-5">
                    <span>Total</span>
                    <span>{{ totalAmount() | currency:'INR':'symbol':'1.0-2' }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="card-footer bg-white d-flex justify-content-end gap-2 py-3">
            <div class="me-auto d-flex align-items-center gap-2">
              <label class="small text-body-secondary mb-0">Page Size</label>
              <select class="form-select form-select-sm" style="width: 90px;" [value]="selectedPageSize" (change)="onPageSizeChange($event)">
                <option value="A4">A4</option>
                <option value="A5">A5</option>
                <option value="A3">A3</option>
              </select>
              <button type="button" class="btn btn-outline-secondary btn-sm" [disabled]="!lastPrintableBill" (click)="printBill()">
                Print Bill
              </button>
              <button type="button" class="btn btn-outline-primary btn-sm" [disabled]="!lastPrintableBill" (click)="exportPdf()">
                Export PDF
              </button>
            </div>
            <button type="button" class="btn btn-light border" (click)="onClear()">Start New Order</button>
            <button type="submit" class="btn btn-primary px-4" [disabled]="billForm.pending || productLines.length === 0 || saveBillLocked">
              Save Bill
            </button>
          </div>
        </div>
      </form>

      <div *ngIf="activeTab === 'products'" class="card billing-card border-0 shadow-sm">
        <div class="card-header bg-white py-3">
          <h5 class="mb-0">Products Management</h5>
        </div>
        <div class="card-body p-4">
          <form
            [formGroup]="productForm"
            (ngSubmit)="saveProduct()"
            (keydown.enter)="onEnterAsTab($event)"
            novalidate
            class="row g-3 mb-4"
          >
            <div class="col-md-5">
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
            <div class="col-md-3">
              <label class="form-label fw-semibold">Stock *</label>
              <input type="number" min="0" class="form-control" formControlName="stock" />
            </div>
            <div class="col-md-2">
              <label class="form-label fw-semibold">Rate *</label>
              <input type="number" min="0" step="0.01" class="form-control" formControlName="rate" />
            </div>
            <div class="col-md-2 d-flex align-items-end gap-2">
              <button type="submit" class="btn btn-primary w-100">
                {{ editingProductId ? 'Update' : 'Add' }}
              </button>
              <button *ngIf="editingProductId" type="button" class="btn btn-light border" (click)="cancelEditProduct()">
                Cancel
              </button>
            </div>
          </form>

          <div class="table-responsive border rounded-3">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Product</th>
                  <th class="text-end">Stock</th>
                  <th class="text-end">Rate</th>
                  <th style="width: 140px;">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let p of productsSignal()">
                  <td>{{ p.name }}</td>
                  <td class="text-end">{{ p.stock }}</td>
                  <td class="text-end">{{ p.rate | currency:'INR':'symbol':'1.0-2' }}</td>
                  <td>
                    <button type="button" class="btn btn-sm btn-outline-primary me-2" (click)="startEditProduct(p)">
                      Edit
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteProduct(p)">
                      Delete
                    </button>
                  </td>
                </tr>
                <tr *ngIf="productsSignal().length === 0">
                  <td colspan="4" class="text-center text-body-secondary py-4">No products found.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .billing-shell {
        --brand: #0d6efd;
        --brand-soft: rgba(13, 110, 253, 0.08);
        --surface: #ffffff;
        --line: rgba(17, 24, 39, 0.1);
        --text-soft: #5b6472;
      }

      .billing-shell .card {
        border-radius: 0.9rem;
        overflow: hidden;
      }

      .billing-card .card-header {
        border-bottom: 1px solid var(--line);
        background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
      }

      .billing-card .card-footer {
        border-top: 1px solid var(--line);
      }

      .billing-tabs {
        background: #eef3fb;
        border: 1px solid rgba(13, 110, 253, 0.15);
        gap: 0.25rem;
      }

      .billing-tabs .nav-link {
        border-radius: 0.55rem;
        color: #31507d;
        font-weight: 600;
        border: 1px solid transparent;
      }

      .billing-tabs .nav-link:hover {
        background: rgba(255, 255, 255, 0.7);
      }

      .billing-tabs .nav-link.active {
        color: #0f172a;
        background: #ffffff;
        border-color: rgba(13, 110, 253, 0.25);
        box-shadow: 0 1px 2px rgba(16, 24, 40, 0.08);
      }

      .form-label {
        font-size: 0.9rem;
      }

      .table-wrap {
        overflow: hidden;
        background: var(--surface);
        border-color: var(--line) !important;
        border-radius: 0.8rem !important;
        max-height: 320px;
      }

      .sale-bill-table {
        table-layout: fixed;
      }

      .sale-bill-table td,
      .sale-bill-table th {
        vertical-align: middle;
        height: 52px;
      }

      .sale-bill-table thead th {
        position: sticky;
        top: 0;
        z-index: 2;
        background: #f8fafc;
      }

      .table {
        margin-bottom: 0;
      }

      .table thead th {
        font-size: 0.76rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        white-space: nowrap;
        color: #4b5563;
        border-bottom-width: 1px;
      }

      .table tbody td {
        border-color: rgba(148, 163, 184, 0.2);
      }

      .table tbody tr:hover {
        background: rgba(13, 110, 253, 0.03);
      }

      .summary-box {
        border: 1px dashed rgba(13, 110, 253, 0.28);
        background: linear-gradient(135deg, rgba(13, 110, 253, 0.08), rgba(13, 110, 253, 0.015));
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.6);
      }

      .summary-box .text-body-secondary {
        color: var(--text-soft) !important;
      }

      .form-control:focus,
      .form-select:focus {
        box-shadow: 0 0 0 0.2rem var(--brand-soft);
        border-color: rgba(13, 110, 253, 0.55);
      }

      .input-group-text {
        background: #f8fafc;
      }

      .badge.text-bg-light {
        background: #f8fbff !important;
        color: #24426d !important;
        border-color: rgba(13, 110, 253, 0.25) !important;
      }

      .btn-primary {
        box-shadow: 0 6px 18px rgba(13, 110, 253, 0.22);
      }

      @media (max-width: 767.98px) {
        .card-body {
          padding: 1rem !important;
        }

        .billing-tabs .nav-link {
          font-size: 0.9rem;
          padding: 0.45rem 0.65rem;
        }
      }
    `
  ]
})
export class BillingComponent implements OnInit {
  private pbService = inject(PbService);
  private cdr = inject(ChangeDetectorRef);
  private initSequence = 0;

  activeTab: 'sales_register' | 'sale_bill' | 'products' = 'sales_register';
  editingProductId: string | null = null;
  editingRegisterId: string | null = null;
  selectedPageSize: PrintPageSize = 'A4';
  selectedRegisterPageSize: PrintPageSize = 'A4';
  lastPrintableBill: PrintableBill | null = null;
  saveBillLocked = false;

  billForm = new FormGroup({
    billno: new FormControl<string>({ value: '', disabled: true }, { nonNullable: true }),
    billdate: new FormControl<string>('', { nonNullable: true }),
    customer: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    productLines: new FormArray<ProductLineFormGroup>([])
  });

  registerForm = new FormGroup({
    billno: new FormControl<string>({ value: '', disabled: true }, { nonNullable: true }),
    billdate: new FormControl<string>('', { nonNullable: true }),
    customer: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    total: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] })
  });

  productForm: ProductFormGroup = new FormGroup({
    name: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    stock: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    rate: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] })
  });

  get productLines(): FormArray<ProductLineFormGroup> {
    return this.billForm.controls.productLines;
  }

  productsSignal = signal<Product[]>([]);
  saleRegisterSignal = signal<BillSummary[]>([]);

  constructor() {
    this.addProductLine();
  }

  ngOnInit(): void {
    this.initializeNewBill();
    this.loadProducts();
    this.loadSaleRegister();
  }

  setTab(tab: 'sales_register' | 'sale_bill' | 'products'): void {
    this.activeTab = tab;
  }

  loadProducts(): void {
    this.pbService.getProducts$().subscribe((products) => {
      this.productsSignal.set(products);
    });
  }

  loadSaleRegister(): void {
    this.pbService.getSaleRegister$().subscribe((items) => {
      this.saleRegisterSignal.set(items);
    });
  }

  initializeNewBill(): void {
    this.saveBillLocked = false;
    const sequence = ++this.initSequence;
    this.pbService.getMaxBillNo$().subscribe((maxNo) => {
      if (sequence !== this.initSequence) {
        return;
      }
      const newBillNo = (maxNo || 0) + 1;
      this.billForm.patchValue({
        billno: String(newBillNo).padStart(6, '0'),
        billdate: new Date().toISOString().split('T')[0],
        customer: ''
      });
      this.registerForm.patchValue({
        billno: String(newBillNo).padStart(6, '0'),
        billdate: new Date().toISOString().split('T')[0],
        customer: '',
        total: 0
      });
      this.editingRegisterId = null;

      this.productLines.clear();
      this.addProductLine();

      setTimeout(() => {
        const customerInput = document.querySelector('input[formControlName="customer"]') as HTMLInputElement | null;
        customerInput?.focus();
      }, 0);
    });
  }

  totalAmount(): number {
    return this.productLines.controls.reduce(
      (sum, control) =>
        sum +
        this.toNumber(control.controls.rate.value) * this.toNumber(control.controls.qty.value),
      0
    );
  }

  private toNumber(value: unknown): number {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  private toDateInputValue(value: string | null | undefined): string {
    if (!value) return '';

    // Accept ISO datetime values and keep only YYYY-MM-DD for <input type="date">.
    const isoMatch = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) {
      return isoMatch[1];
    }

    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }

    return '';
  }

  onEnterAsTab(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const fromFreeQty = target.getAttribute('formcontrolname') === 'freeQty';
    if (fromFreeQty) {
      event.preventDefault();
      event.stopPropagation();
      const addButton = document.querySelector<HTMLElement>('button[data-add-line-button="true"]');
      addButton?.focus();
      return;
    }

    const addLineButtonPressed = target.getAttribute('data-add-line-button') === 'true';
    if (addLineButtonPressed) {
      event.preventDefault();
      event.stopPropagation();
      this.addProductLine();
      setTimeout(() => this.focusLastProductDropdown(), 0);
      return;
    }

    const tag = target.tagName.toLowerCase();
    if (tag === 'textarea') return;

    const form = target.closest('form');
    if (!form) return;

    const focusables = Array.from(
      form.querySelectorAll<HTMLElement>(
        'input, select, textarea, button, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => {
      const isInput = el as HTMLInputElement;
      const hiddenInput = isInput.tagName?.toLowerCase() === 'input' && isInput.type === 'hidden';
      return !el.hasAttribute('disabled') && el.tabIndex !== -1 && !hiddenInput && el.offsetParent !== null;
    });

    const currentIndex = focusables.indexOf(target);
    if (currentIndex === -1) return;

    event.preventDefault();
    event.stopPropagation();

    const next = focusables[currentIndex + 1];
    if (next) {
      next.focus();
    } else {
      (target as HTMLElement).blur();
    }
  }

  private focusLastProductDropdown(): void {
    const selects = document.querySelectorAll<HTMLSelectElement>('select[formControlName="productId"]');
    const last = selects.item(selects.length - 1);
    if (last) {
      last.focus();
    }
  }

  addProductLine(lineData?: {
    productId?: string;
    stock?: number;
    rate?: number;
    qty?: number;
    freeQty?: number;
  }): void {
    const line: ProductLineFormGroup = new FormGroup({
      productId: new FormControl<string>(lineData?.productId ?? '', { nonNullable: true }),
      stock: new FormControl<number>(lineData?.stock ?? 0, { nonNullable: true }),
      rate: new FormControl<number>(lineData?.rate ?? 0, { nonNullable: true, validators: [Validators.min(0)] }),
      qty: new FormControl<number>(lineData?.qty ?? 0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
      freeQty: new FormControl<number>(lineData?.freeQty ?? 0, { nonNullable: true, validators: [Validators.min(0)] })
    });
    this.productLines.push(line);
  }

  removeProductLine(index: number): void {
    this.productLines.removeAt(index);
    if (this.productLines.length === 0) {
      this.addProductLine();
    }
  }

  onSaveRegister(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    const formValue = this.registerForm.getRawValue();
    const headerData: Omit<BillSummary, 'id'> = {
      billno: formValue.billno,
      billdate: formValue.billdate,
      tab: 'Sale Register',
      customer: formValue.customer,
      total: this.toNumber(formValue.total)
    };

    const request$ = this.editingRegisterId
      ? this.pbService.updateBillSummary$(this.editingRegisterId, headerData)
      : this.saveBillWithRetry(headerData, []);

    request$.subscribe({
      next: () => {
        alert(this.editingRegisterId ? 'Register updated successfully!' : 'Register saved successfully!');
        this.loadSaleRegister();
        this.onClear();
      },
      error: (err: unknown) => {
        const message = err instanceof Error ? err.message : 'Unknown error';
        alert(`Save failed: ${message}`);
      }
    });
  }

  onSaveBill(): void {
    if (this.saveBillLocked) {
      return;
    }

    if (this.billForm.invalid || this.productLines.length === 0) {
      this.billForm.markAllAsTouched();
      return;
    }

    const formValue = this.billForm.getRawValue();
    const lines = formValue.productLines
      .filter((line) => !!line.productId)
      .map((line) => ({
        ...line,
        stock: this.toNumber(line.stock),
        rate: this.toNumber(line.rate),
        qty: this.toNumber(line.qty),
        freeQty: this.toNumber(line.freeQty)
      }));

    if (lines.length === 0) {
      alert('Add at least one product line with a selected product.');
      return;
    }

    const headerData: Omit<BillSummary, 'id'> = {
      billno: formValue.billno,
      billdate: formValue.billdate,
      tab: this.activeTab === 'sale_bill' ? 'Sale Bill' : 'Sale Register',
      customer: formValue.customer,
      total: this.totalAmount()
    };

    const request$ = this.editingRegisterId
      ? this.pbService
          .updateBillSummary$(this.editingRegisterId, headerData)
          .pipe(
            switchMap(() =>
              this.replaceBillDetails$(this.editingRegisterId as string, formValue.billno, lines)
            )
          )
      : this.saveBillWithRetry(headerData, lines);

    this.saveBillLocked = true;
    request$.subscribe({
      next: () => {
        this.lastPrintableBill = {
          billno: formValue.billno,
          billdate: formValue.billdate,
          customer: formValue.customer,
          lines: lines.map((line) => ({
            productName: this.getProductName(line.productId),
            stock: line.stock,
            rate: line.rate,
            qty: line.qty,
            freeQty: line.freeQty,
            amount: line.rate * line.qty
          })),
          total: this.totalAmount()
        };
        this.loadSaleRegister();
        alert(this.editingRegisterId ? 'Bill updated successfully!' : 'Bill saved successfully!');
        this.onClear();
      },
      error: (err: unknown) => {
        this.saveBillLocked = false;
        const message = err instanceof Error ? err.message : 'Unknown error';
        alert(`Save failed: ${message}`);
      }
    });
  }

  private saveBillWithRetry(
    headerData: Omit<BillSummary, 'id'>,
    lines: Array<{
      productId: string;
      stock: number;
      rate: number;
      qty: number;
      freeQty: number;
    }>,
    attempt = 0
  ): Observable<unknown> {
    return this.pbService.createBillSummary(headerData).pipe(
      switchMap((billRes) => {
        if (!billRes.id) {
          throw new Error('Header save failed: missing bill id');
        }

        const detailRequests = lines.map((line) => {
          const detailData: Omit<SalesDetail, 'id'> = {
            bill_id: billRes.id as string,
            product_id: line.productId,
            product_name: this.getProductName(line.productId),
            stock: line.stock,
            rate: line.rate,
            qty: line.qty,
            free_qty: line.freeQty,
            amount: line.rate * line.qty
          };
          return this.pbService.createSalesDetail(detailData);
        });

        return detailRequests.length > 0 ? forkJoin(detailRequests) : of([]);
      }),
      catchError((err: unknown) => {
        const httpErr = err as HttpErrorResponse;
        const duplicateBillNo = httpErr?.status === 400 && httpErr?.error?.data?.billno?.code === 'validation_not_unique';

        if (duplicateBillNo && attempt < 2) {
          return this.pbService.getMaxBillNo$().pipe(
            switchMap((maxNo) => {
              const retryBillNo = String((maxNo || 0) + 1).padStart(6, '0');
              this.billForm.patchValue({ billno: retryBillNo });
              this.registerForm.patchValue({ billno: retryBillNo });
              return this.saveBillWithRetry({ ...headerData, billno: retryBillNo }, lines, attempt + 1);
            })
          );
        }

        return throwError(() => {
          if (duplicateBillNo) {
            return new Error('Bill number already exists. Please try saving again.');
          }
          return new Error(httpErr?.error?.message || httpErr?.message || 'Save failed.');
        });
      })
    );
  }

  private replaceBillDetails$(
    billId: string,
    billNo: string,
    lines: Array<{
      productId: string;
      stock: number;
      rate: number;
      qty: number;
      freeQty: number;
    }>
  ): Observable<unknown> {
    return this.pbService.getSalesDetailsByBillId$(billId, billNo).pipe(
      switchMap((existingDetails) => {
        const deleteRequests = existingDetails
          .filter((detail) => !!detail.id)
          .map((detail) => this.pbService.deleteSalesDetail$(detail.id as string));

        const delete$ = deleteRequests.length > 0 ? forkJoin(deleteRequests) : of([]);

        return delete$.pipe(
          switchMap(() => {
            const createRequests = lines.map((line) => {
              const detailData: Omit<SalesDetail, 'id'> = {
                bill_id: billId,
                product_id: line.productId,
                product_name: this.getProductName(line.productId),
                stock: line.stock,
                rate: line.rate,
                qty: line.qty,
                free_qty: line.freeQty,
                amount: line.rate * line.qty
              };
              return this.pbService.createSalesDetail(detailData);
            });

            return createRequests.length > 0 ? forkJoin(createRequests) : of([]);
          })
        );
      })
    );
  }

  onClear(): void {
    this.initializeNewBill();
  }

  clearRegisterForm(): void {
    this.editingRegisterId = null;
    this.pbService.getMaxBillNo$().subscribe((maxNo) => {
      const nextBillNo = String((maxNo || 0) + 1).padStart(6, '0');
      this.registerForm.patchValue({
        billno: nextBillNo,
        billdate: new Date().toISOString().split('T')[0],
        customer: '',
        total: 0
      });
    });
  }

  editRegister(item: BillSummary): void {
    // Cancel any in-flight initializeNewBill response that could overwrite loaded bill lines.
    this.initSequence++;
    const normalizedBillDate = this.toDateInputValue(item.billdate);
    this.editingRegisterId = item.id ?? null;
    this.registerForm.patchValue({
      billno: item.billno,
      billdate: normalizedBillDate,
      customer: item.customer,
      total: this.toNumber(item.total)
    });

    this.billForm.patchValue({
      billno: item.billno,
      billdate: normalizedBillDate,
      customer: item.customer
    });

    this.activeTab = 'sale_bill';
    this.cdr.detectChanges();

    if (!item.id) {
      this.productLines.clear();
      this.addProductLine();
      return;
    }

    this.pbService.getSalesDetailsByBillId$(item.id, item.billno).subscribe((details) => {
      // Ensure Tab2 view is fully initialized before mutating the FormArray rows.
      setTimeout(() => {
        this.productLines.clear();

        if (details.length === 0) {
          this.addProductLine();
          this.cdr.detectChanges();
          return;
        }

        details.forEach((detail) => {
          this.addProductLine({
            productId: detail.product_id,
            stock: detail.stock,
            rate: detail.rate,
            qty: detail.qty,
            freeQty: detail.free_qty
          });
        });

        this.cdr.detectChanges();
      }, 0);
    });
  }

  deleteRegister(item: BillSummary): void {
    if (!item.id) return;
    if (!confirm(`Delete register bill #${item.billno}?`)) return;

    this.pbService.deleteBillSummary$(item.id).subscribe({
      next: () => {
        if (this.editingRegisterId === item.id) this.editingRegisterId = null;
        this.loadSaleRegister();
      },
      error: (err: Error) => alert(err.message)
    });
  }

  printRegister(item: BillSummary): void {
    this.openRegisterPrintable(item, 'print');
  }

  exportRegisterPdf(item: BillSummary): void {
    this.openRegisterPrintable(item, 'pdf');
  }

  onRegisterPageSizeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as PrintPageSize;
    this.selectedRegisterPageSize = value;
  }

  private openRegisterPrintable(item: BillSummary, mode: 'print' | 'pdf'): void {
    const pageSize = this.selectedRegisterPageSize.toLowerCase();
    const win = window.open('', '_blank', 'width=720,height=640');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Sale Register ${item.billno}</title>
          <style>
            @page { size: ${pageSize}; margin: 12mm; }
            body{font-family:Arial;padding:24px}
            table{border-collapse:collapse;width:100%}
            td,th{border:1px solid #ddd;padding:8px}
          </style>
        </head>
        <body>
          <h2>Sale Register</h2>
          <table>
            <tr><th>Bill No</th><td>${item.billno}</td></tr>
            <tr><th>Date</th><td>${item.billdate}</td></tr>
            <tr><th>Customer</th><td>${item.customer}</td></tr>
            <tr><th>Total Amount</th><td>${item.total}</td></tr>
          </table>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
    if (mode === 'pdf') {
      // same print dialog; choose "Save as PDF"
    }
  }

  onPageSizeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as PrintPageSize;
    this.selectedPageSize = value;
  }

  printBill(): void {
    this.openPrintableBill('print');
  }

  exportPdf(): void {
    this.openPrintableBill('pdf');
  }

  private openPrintableBill(mode: 'print' | 'pdf'): void {
    if (!this.lastPrintableBill) {
      return;
    }

    const pageSize = this.selectedPageSize.toLowerCase();
    const bill = this.lastPrintableBill;
    const rows = bill.lines
      .map(
        (l) => `
        <tr>
          <td>${l.productName}</td>
          <td style="text-align:center">${l.stock}</td>
          <td style="text-align:center">${l.rate.toFixed(2)}</td>
          <td style="text-align:center">${l.qty}</td>
          <td style="text-align:center">${l.freeQty}</td>
          <td style="text-align:right">${l.amount.toFixed(2)}</td>
        </tr>`
      )
      .join('');

    const win = window.open('', '_blank', 'width=900,height=800');
    if (!win) return;

    win.document.write(`
      <html>
        <head>
          <title>Bill ${bill.billno}</title>
          <style>
            @page { size: ${pageSize}; margin: 12mm; }
            body { font-family: Arial, sans-serif; color:#111; }
            h2 { margin-bottom: 6px; }
            .meta { margin-bottom: 14px; }
            .meta div { margin: 2px 0; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #d1d5db; padding: 8px; font-size: 12px; }
            th { background: #f3f4f6; text-transform: uppercase; letter-spacing: .04em; }
            .total { margin-top: 10px; text-align: right; font-weight: bold; font-size: 16px; }
          </style>
        </head>
        <body>
          <h2>Sale Bill</h2>
          <div class="meta">
            <div><strong>Bill No:</strong> ${bill.billno}</div>
            <div><strong>Date:</strong> ${bill.billdate}</div>
            <div><strong>Customer:</strong> ${bill.customer}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Stock</th>
                <th>Rate</th>
                <th>Qty</th>
                <th>Free</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="total">Total: ${bill.total.toFixed(2)}</div>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
    if (mode === 'pdf') {
      // same print dialog; user chooses "Save as PDF"
    }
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
      rate: product.rate
    });
  }

  cancelEditProduct(): void {
    this.editingProductId = null;
    this.productForm.reset({
      name: '',
      stock: 0,
      rate: 0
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

  getProductName(productId: string): string {
    const product = this.productsSignal().find((p) => p.id === productId);
    return product ? product.name : 'Unknown Product';
  }
}
