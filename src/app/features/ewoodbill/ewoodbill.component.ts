import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, catchError, concatMap, forkJoin, from, map, of, switchMap, throwError, toArray } from 'rxjs';
import { BillViewRow, PbService } from '../../core/pb.service';
import { BillSummary } from '../../shared/models/bill-summary.model';
import { Product } from '../../shared/models/product.model';
import { SalesDetail } from '../../shared/models/sales-detail.model';

type LineFormGroup = FormGroup<{
  productSearch: FormControl<string>;
  productId: FormControl<string>;
  qty: FormControl<number>;
  length: FormControl<number>;
  width: FormControl<number>;
  thick: FormControl<number>;
  cft: FormControl<number>;
  rate: FormControl<number>;
  amount: FormControl<number>;
}>;

type LineState = {
  open: boolean;
  openUp: boolean;
  highlightedIndex: number;
  filtered: Product[];
};

type ReportType = 'BillSummary' | 'ProductSummary' | 'ProductDetail';
type PageSize = 'A3' | 'A4';
type PrintDocumentType = 'cuttinglist' | 'asperestimate' | 'forestbill' | 'novat' | 'noitem' | 'estimatebook';

type BillSummaryReportRow = {
  billno: string;
  billdate: string;
  customer: string;
  totalamt: number;
};

type ProductSummaryReportRow = {
  product: string;
  qty: number;
  free: number;
  amount: number;
};

type ProductDetailReportRow = {
  billno: string;
  billdate: string;
  customer: string;
  product: string;
  qty: number;
  free: number;
  amount: number;
};

@Component({
  selector: 'app-ewoodbill',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="newsale-shell" [ngClass]="'tab-bg-' + activeTab">
      <ul class="nav nav-pills mb-3">
        <li class="nav-item">
          <button
            type="button"
            class="nav-link"
            [class.active]="activeTab === 'sales_register'"
            (click)="setTab('sales_register')"
          >
            Sales Register
          </button>
        </li>
        <li class="nav-item">
          <button
            type="button"
            class="nav-link"
            [class.active]="activeTab === 'sale_bill'"
            (click)="setTab('sale_bill')"
          >
            EWood Bill
          </button>
        </li>
        <li class="nav-item">
          <button
            type="button"
            class="nav-link"
            [class.active]="activeTab === 'reporting'"
            (click)="setTab('reporting')"
          >
            Reporting
          </button>
        </li>
      </ul>

      <div *ngIf="activeTab === 'sales_register'" class="card border-0 shadow-sm">
        <div class="card-header bg-white py-2">
          <h5 class="mb-0">Sales Register</h5>
        </div>
        <div class="card-body p-0">
          <div class="table-responsive border-top">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Bill No</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th class="text-end">Total</th>
                  <th style="width: 320px;">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let row of saleRegisterSignal()">
                  <td>{{ row.billno }}</td>
                  <td>{{ row.billdate }}</td>
                  <td>{{ row.customer }}</td>
                  <td class="text-end">{{ row.total | currency:'INR':'symbol':'1.0-2' }}</td>
                  <td>
                    <button type="button" class="btn btn-sm btn-outline-primary me-2" (click)="editRegister(row)">
                      Edit
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-danger me-2" (click)="deleteRegister(row)">
                      Delete
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-secondary me-2" (click)="printRegister(row)">
                      Print Bill
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-dark" (click)="exportRegisterBill(row)">
                      Export Bill
                    </button>
                  </td>
                </tr>
                <tr *ngIf="saleRegisterSignal().length === 0">
                  <td colspan="5" class="text-center text-body-secondary py-4">No records found.</td>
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
      <div class="card border-0 shadow-sm">
        <div class="card-header bg-white py-2 d-flex justify-content-between align-items-center">
          <div>
            <h5 class="mb-0">EWood Bill</h5>
            <small class="text-body-secondary">Search products, add dimensions and save bill</small>
          </div>
          <span class="badge text-bg-light border">Lines: {{ lines.length }}</span>
        </div>

        <div class="card-body p-3">
          <div class="row g-2 mb-2">
            <div class="col-md-2">
              <div class="d-flex align-items-center gap-2">
                <label class="form-label fw-semibold mb-0 text-nowrap">Bill No.</label>
                <div class="input-group input-group-sm">
                  <span class="input-group-text">#</span>
                  <input type="text" class="form-control" formControlName="billno" readonly />
                </div>
              </div>
            </div>
            <div class="col-md-3">
              <div class="d-flex align-items-center gap-2">
                <label class="form-label fw-semibold mb-0 text-nowrap">Date</label>
                <input type="date" class="form-control form-control-sm" formControlName="billdate" />
              </div>
            </div>
            <div class="col-md-7">
              <div class="d-flex align-items-center gap-2">
                <label class="form-label fw-semibold mb-0 text-nowrap">Customer *</label>
                <div class="w-100">
                  <input
                    id="sale-bill-customer"
                    type="text"
                    class="form-control form-control-sm"
                    formControlName="customer"
                    placeholder="Enter customer"
                    [class.is-invalid]="billForm.controls.customer.invalid && billForm.controls.customer.touched"
                  />
                  <div class="invalid-feedback">Customer name is required.</div>
                </div>
              </div>
            </div>
          </div>

          <div class="table-responsive border rounded-3 lines-table-wrap">
            <table class="table align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th style="width: 4%">Sr</th>
                  <th style="width: 24%">Product Searchbar</th>
                  <th style="width: 9%" class="text-center">Length</th>
                  <th style="width: 9%" class="text-center">Width</th>
                  <th style="width: 9%" class="text-center">Thick</th>
                  <th style="width: 8%" class="text-center">Qty</th>
                  <th style="width: 10%" class="text-center">Rate</th>
                  <th style="width: 9%" class="text-center">CFT</th>
                  <th style="width: 10%" class="text-end">Amount</th>
                  <th style="width: 8%"></th>
                </tr>
              </thead>
              <tbody formArrayName="lines">
                <tr *ngFor="let line of lines.controls; let i = index" [formGroupName]="i">
                  <td class="text-center">{{ i + 1 }}</td>
                  <td class="position-relative">
                    <input
                      [id]="'product-search-' + i"
                      type="text"
                      class="form-control form-control-sm product-search-input"
                      formControlName="productSearch"
                      placeholder="Type product name and press Enter"
                      (input)="onSearchInput(i)"
                      (focus)="openSuggestions(i)"
                      (keydown)="onSearchKeydown($event, i)"
                    />

                    <div
                      *ngIf="lineStatesSignal()[i]?.open"
                      class="suggestion-panel shadow-sm"
                      [class.open-up]="lineStatesSignal()[i]?.openUp"
                    >
                      <table class="table table-sm mb-0 suggestion-table">
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th class="text-end">Stock</th>
                            <th class="text-end">Rate</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr
                            *ngFor="let p of lineStatesSignal()[i].filtered; let j = index"
                            [id]="'suggestion-' + i + '-' + j"
                            [class.row-highlight]="lineStatesSignal()[i].highlightedIndex === j"
                            (mouseenter)="setHighlightedSuggestion(i, j)"
                            (mousedown)="selectSuggestion(i, p)"
                          >
                            <td>{{ p.name }}</td>
                            <td class="text-end">{{ p.stock }}</td>
                            <td class="text-end">{{ p.rate | number:'1.2-2' }}</td>
                          </tr>
                          <tr *ngIf="lineStatesSignal()[i].filtered.length === 0">
                            <td colspan="3" class="text-center text-body-secondary py-2">
                              No matching products found.
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </td>
                  <td>
                    <input
                      [id]="'length-input-' + i"
                      type="number"
                      min="0"
                      step="0.01"
                      class="form-control form-control-sm text-center"
                      formControlName="length"
                      (input)="onLineValueChange(i)"
                      (keydown.enter)="onLengthEnter($any($event), i)"
                    />
                  </td>
                  <td>
                    <input
                      [id]="'width-input-' + i"
                      type="number"
                      min="0"
                      step="0.01"
                      class="form-control form-control-sm text-center"
                      formControlName="width"
                      (input)="onLineValueChange(i)"
                      (focus)="onFieldFocus('width', i)"
                    />
                  </td>
                  <td>
                    <input
                      [id]="'thick-input-' + i"
                      type="number"
                      min="0"
                      step="0.01"
                      class="form-control form-control-sm text-center"
                      formControlName="thick"
                      (input)="onLineValueChange(i)"
                      (focus)="onFieldFocus('thick', i)"
                    />
                  </td>
                  <td>
                    <input
                      [id]="'qty-input-' + i"
                      type="number"
                      min="1"
                      class="form-control form-control-sm text-center"
                      formControlName="qty"
                      (input)="onLineValueChange(i)"
                      (focus)="onFieldFocus('qty', i)"
                    />
                  </td>
                  <td>
                    <input
                      [id]="'rate-input-' + i"
                      type="number"
                      min="0"
                      step="0.01"
                      class="form-control form-control-sm text-center"
                      formControlName="rate"
                      (input)="onLineValueChange(i)"
                      (focus)="onFieldFocus('rate', i)"
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="0.001"
                      class="form-control form-control-sm text-center"
                      formControlName="cft"
                      readonly
                    />
                  </td>
                  <td>
                    <input
                      [id]="'rate-input-' + i"
                      type="number"
                      min="0"
                      step="0.01"
                      class="form-control form-control-sm text-center"
                      formControlName="rate"
                      (input)="onLineValueChange(i)"
                      (focus)="onFieldFocus('rate', i)"
                    />
                  </td>
                  <td class="text-end fw-semibold">{{ line.controls.amount.value | currency:'INR':'symbol':'1.0-2' }}</td>
                  <td class="text-center">
                    <button type="button" class="btn btn-sm btn-outline-danger" (click)="removeLine(i)">X</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="mt-3 d-flex justify-content-between align-items-center gap-3 flex-wrap">
            <button
              type="button"
              class="btn btn-outline-success btn-sm"
              data-add-product-button="true"
              (click)="addLine()"
            >
              + Add New Product
            </button>
            <div class="d-flex align-items-center gap-2 mx-auto">
              <button type="button" class="btn btn-light border btn-sm" (click)="initializeNewBill()">Clear</button>
              <button type="submit" class="btn btn-primary btn-sm px-4" [disabled]="saveBillLocked">Save Bill</button>
              <span class="badge text-bg-light border">Total Qty: {{ totalQty() }}</span>
              <span class="badge text-bg-light border">Total CFT: {{ totalCft() | number:'1.2-2' }}</span>
            </div>
            <div class="fw-bold fs-5">Total: {{ totalAmount() | currency:'INR':'symbol':'1.0-2' }}</div>
          </div>
        </div>
      </div>
      </form>

      <div *ngIf="showPostSavePrintModal" class="post-save-modal-backdrop">
        <div class="post-save-modal shadow">
          <h5 class="mb-2">Bill Saved</h5>
          <p class="text-body-secondary mb-3">Choose page size, then print or export to PDF.</p>
          <div class="d-flex align-items-center gap-2 mb-3">
            <label class="form-label mb-0 fw-semibold">Page Size</label>
            <select class="form-select form-select-sm" style="width: 100px" [value]="printPageSize" (change)="onPrintPageSizeChange($event)">
              <option value="A3">A3</option>
              <option value="A4">A4</option>
            </select>
            <label class="form-label mb-0 fw-semibold ms-2">Print Type</label>
            <select class="form-select form-select-sm" style="width: 160px" [value]="printDocumentType" (change)="onPrintDocumentTypeChange($event)">
              <option value="cuttinglist">cuttinglist</option>
              <option value="asperestimate">asperestimate</option>
              <option value="forestbill">forestbill</option>
              <option value="novat">novat</option>
              <option value="noitem">noitem</option>
              <option value="estimatebook">estimatebook</option>
            </select>
          </div>
          <div class="d-flex gap-2 justify-content-end">
            <button type="button" class="btn btn-outline-secondary btn-sm" (click)="printCurrentBill()">Print</button>
            <button type="button" class="btn btn-outline-dark btn-sm" (click)="exportCurrentBillPdf()">Export PDF</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="exitPostSaveModal()">Exit</button>
          </div>
        </div>
      </div>

      <div *ngIf="activeTab === 'reporting'" class="card border-0 shadow-sm">
        <div class="card-header bg-white py-2">
          <h5 class="mb-0">Reporting</h5>
        </div>
        <div class="card-body p-3">
          <form [formGroup]="reportForm" class="row g-2 mb-3">
            <div class="col-md-2">
              <label class="form-label fw-semibold">From Date</label>
              <input type="date" class="form-control form-control-sm" formControlName="fromDate" />
            </div>
            <div class="col-md-2">
              <label class="form-label fw-semibold">To Date</label>
              <input type="date" class="form-control form-control-sm" formControlName="toDate" />
            </div>
            <div class="col-md-2">
              <label class="form-label fw-semibold">Customer</label>
              <select class="form-select form-select-sm" formControlName="customer">
                <option value="">All Customers</option>
                <option *ngFor="let c of reportCustomersSignal()" [value]="c">{{ c }}</option>
              </select>
            </div>
            <div class="col-md-2">
              <label class="form-label fw-semibold">Product</label>
              <select class="form-select form-select-sm" formControlName="productId">
                <option value="">All Products</option>
                <option *ngFor="let p of productsSignal()" [value]="p.id">{{ p.name }}</option>
              </select>
            </div>
            <div class="col-md-2">
              <label class="form-label fw-semibold">Type</label>
              <select class="form-select form-select-sm" formControlName="type">
                <option value="BillSummary">BillSummary</option>
                <option value="ProductSummary">ProductSummary</option>
                <option value="ProductDetail">ProductDetail</option>
              </select>
            </div>
            <div class="col-md-2 d-flex align-items-end">
              <button type="button" class="btn btn-primary w-100 btn-sm" (click)="onGenerateReport()">
                Generate
              </button>
            </div>
          </form>

          <div *ngIf="reportForm.controls.type.value === 'BillSummary'" class="table-responsive border rounded-3">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Bill No</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th class="text-end">Total Amt</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let r of billSummaryRowsSignal()">
                  <td>{{ r.billno }}</td>
                  <td>{{ r.billdate }}</td>
                  <td>{{ r.customer }}</td>
                  <td class="text-end">{{ r.totalamt | currency:'INR':'symbol':'1.0-2' }}</td>
                </tr>
                <tr *ngIf="billSummaryRowsSignal().length === 0">
                  <td colspan="4" class="text-center text-body-secondary py-4">
                    {{ reportLoading() ? 'Generating report...' : 'No report rows. Set filters and click Generate.' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div *ngIf="reportForm.controls.type.value === 'ProductSummary'" class="table-responsive border rounded-3">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Product</th>
                  <th class="text-end">Sum(Qty)</th>
                  <th class="text-end">Sum(Free)</th>
                  <th class="text-end">Sum(Amount)</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let r of productSummaryRowsSignal()">
                  <td>{{ r.product }}</td>
                  <td class="text-end">{{ r.qty }}</td>
                  <td class="text-end">{{ r.free }}</td>
                  <td class="text-end">{{ r.amount | currency:'INR':'symbol':'1.0-2' }}</td>
                </tr>
                <tr *ngIf="productSummaryRowsSignal().length === 0">
                  <td colspan="4" class="text-center text-body-secondary py-4">
                    {{ reportLoading() ? 'Generating report...' : 'No report rows. Set filters and click Generate.' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div *ngIf="reportForm.controls.type.value === 'ProductDetail'" class="table-responsive border rounded-3">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Bill No</th>
                  <th>Date</th>
                  <th>Product</th>
                  <th class="text-end">Qty</th>
                  <th class="text-end">Free</th>
                  <th class="text-end">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let r of productDetailRowsSignal()">
                  <td>{{ r.billno }}</td>
                  <td>{{ r.billdate }}</td>
                  <td>{{ r.product }}</td>
                  <td class="text-end">{{ r.qty }}</td>
                  <td class="text-end">{{ r.free }}</td>
                  <td class="text-end">{{ r.amount | currency:'INR':'symbol':'1.0-2' }}</td>
                </tr>
                <tr *ngIf="productDetailRowsSignal().length === 0">
                  <td colspan="6" class="text-center text-body-secondary py-4">
                    {{ reportLoading() ? 'Generating report...' : 'No report rows. Set filters and click Generate.' }}
                  </td>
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
      .newsale-shell {
        padding: 0.75rem;
        border-radius: 0.9rem;
        transition: background 180ms ease;
      }

      .newsale-shell.tab-bg-sales_register {
        background: linear-gradient(180deg, #f5fff8 0%, #eefcf3 100%);
      }

      .newsale-shell.tab-bg-sale_bill {
        background: linear-gradient(180deg, #f4f9ff 0%, #edf5ff 100%);
      }

      .newsale-shell.tab-bg-reporting {
        background: linear-gradient(180deg, #fff8ef 0%, #fff3e3 100%);
      }

      .suggestion-panel {
        position: absolute;
        z-index: 20;
        top: calc(100% + 2px);
        left: 0;
        width: 100%;
        background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
        border: 1px solid #bfd3ea;
        border-radius: 0.75rem;
        overflow: hidden;
        margin-top: 2px;
        max-height: 390px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: #9fb2c8 #eef3f8;
        box-shadow: 0 12px 24px rgba(15, 23, 42, 0.14);
      }

      .suggestion-panel::-webkit-scrollbar {
        width: 8px;
      }

      .suggestion-panel::-webkit-scrollbar-track {
        background: #eef3f8;
      }

      .suggestion-panel::-webkit-scrollbar-thumb {
        background: #9fb2c8;
        border-radius: 999px;
      }

      .table-responsive {
        overflow: visible;
      }

      .suggestion-panel thead th {
        position: sticky;
        top: 0;
        background: #f8fafc;
        font-size: 0.74rem;
      }

      .suggestion-panel tbody tr {
        cursor: pointer;
      }

      .suggestion-panel tbody tr.row-highlight {
        background: linear-gradient(90deg, #dbeafe 0%, #e0f2fe 100%);
        outline: 1px solid #7db8ff;
      }

      .suggestion-panel.open-up {
        top: auto;
        bottom: calc(100% + 2px);
      }

      .lines-table-wrap {
        /* Keep visible area to ~10 body rows + sticky header */
        height: 430px;
        max-height: 430px;
        overflow-y: auto;
        overflow-x: hidden;
      }

      .lines-table-wrap thead th {
        position: sticky;
        top: 0;
        z-index: 3;
        background: #f8fafc;
      }

      .lines-table-wrap .table > :not(caption) > * > * {
        padding-top: 0.22rem;
        padding-bottom: 0.22rem;
      }

      .lines-table-wrap .table tbody td {
        line-height: 1.1;
      }

      .lines-table-wrap .form-control-sm {
        min-height: 1.5rem;
        padding-top: 0.1rem;
        padding-bottom: 0.1rem;
      }

      .product-search-input {
        min-height: 42px;
        border-radius: 0.65rem;
        border: 1px solid #c6d9ef;
        background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
      }

      .product-search-input:focus {
        border-color: #5ca9ff;
        box-shadow: 0 0 0 0.2rem rgba(92, 169, 255, 0.22);
      }

      .suggestion-table thead th {
        background: linear-gradient(90deg, #f0f7ff 0%, #e0f2fe 100%);
        color: #1f3b5c;
        border-bottom: 1px solid #c7dbef;
        font-weight: 700;
        letter-spacing: 0.03em;
      }

      .suggestion-table tbody td {
        border-color: #e3edf7;
      }

      .suggestion-table tbody tr:nth-child(odd):not(.row-highlight) {
        background: #fcfdff;
      }

      .post-save-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1050;
      }

      .post-save-modal {
        width: min(420px, calc(100vw - 2rem));
        background: #fff;
        border-radius: 0.8rem;
        border: 1px solid #dbe7f4;
        padding: 1rem;
      }
    `
  ]
})
export class EwoodBillComponent implements OnInit {
  private pbService = inject(PbService);
  private initSequence = 0;

  activeTab: 'sales_register' | 'sale_bill' | 'reporting' = 'sale_bill';
  editingRegisterId: string | null = null;
  productsSignal = signal<Product[]>([]);
  saleRegisterSignal = signal<BillSummary[]>([]);
  reportCustomersSignal = signal<string[]>([]);
  billSummaryRowsSignal = signal<BillSummaryReportRow[]>([]);
  productSummaryRowsSignal = signal<ProductSummaryReportRow[]>([]);
  productDetailRowsSignal = signal<ProductDetailReportRow[]>([]);
  reportLoading = signal(false);
  lineStatesSignal = signal<LineState[]>([]);
  printPageSize: PageSize = 'A4';
  printDocumentType: PrintDocumentType = 'asperestimate';
  showPostSavePrintModal = false;
  saveBillLocked = false;

  billForm = new FormGroup({
    billno: new FormControl<string>({ value: '', disabled: true }, { nonNullable: true }),
    billdate: new FormControl<string>('', { nonNullable: true }),
    customer: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    lines: new FormArray<LineFormGroup>([])
  });

  reportForm = new FormGroup({
    fromDate: new FormControl<string>(new Date().toISOString().split('T')[0], { nonNullable: true }),
    toDate: new FormControl<string>(new Date().toISOString().split('T')[0], { nonNullable: true }),
    customer: new FormControl<string>('', { nonNullable: true }),
    productId: new FormControl<string>('', { nonNullable: true }),
    type: new FormControl<ReportType>('BillSummary', { nonNullable: true })
  });

  get lines(): FormArray<LineFormGroup> {
    return this.billForm.controls.lines;
  }

  ngOnInit(): void {
    this.loadProducts();
    this.loadSaleRegister();
    this.initializeNewBill();
  }

  setTab(tab: 'sales_register' | 'sale_bill' | 'reporting'): void {
    this.activeTab = tab;
    if (tab === 'sale_bill') {
      setTimeout(() => {
        const customerInput = document.getElementById('sale-bill-customer') as HTMLInputElement | null;
        customerInput?.focus();
      }, 0);
    }
  }

  loadProducts(): void {
    this.pbService.getProducts$().subscribe((products) => {
      this.productsSignal.set(products);

      // Refresh current row suggestions after async load so dropdowns show data immediately.
      this.lineStatesSignal().forEach((state, index) => {
        const query = this.lines.at(index)?.controls.productSearch.value ?? '';
        state.filtered = this.getFilteredProducts(query);
        if (state.highlightedIndex >= state.filtered.length) {
          state.highlightedIndex = 0;
        }
      });
      this.lineStatesSignal.set([...this.lineStatesSignal()]);
    });
  }

  loadSaleRegister(): void {
    this.pbService.getSaleRegister$().subscribe((items) => {
      this.saleRegisterSignal.set(items);
      const customers = Array.from(
        new Set(items.map((x) => x.customer?.trim()).filter((x): x is string => !!x))
      ).sort((a, b) => a.localeCompare(b));
      this.reportCustomersSignal.set(customers);
    });
  }

  initializeNewBill(): void {
    this.saveBillLocked = false;
    const sequence = ++this.initSequence;
    this.pbService.getMaxBillNo$().subscribe((maxNo) => {
      if (sequence !== this.initSequence) return;

      const nextBillNo = String((maxNo || 0) + 1).padStart(6, '0');
      this.billForm.patchValue({
        billno: nextBillNo,
        billdate: new Date().toISOString().split('T')[0],
        customer: ''
      });

      this.lines.clear();
      this.lineStatesSignal.set([]);
      this.editingRegisterId = null;
      this.showPostSavePrintModal = false;
      this.addLine();
    });
  }

  addLine(): void {
    const line: LineFormGroup = new FormGroup({
      productSearch: new FormControl<string>('', { nonNullable: true }),
      productId: new FormControl<string>('', { nonNullable: true }),
      qty: new FormControl<number>(1, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
      length: new FormControl<number>(0, { nonNullable: true, validators: [Validators.min(0)] }),
      width: new FormControl<number>(0, { nonNullable: true, validators: [Validators.min(0)] }),
      thick: new FormControl<number>(0, { nonNullable: true, validators: [Validators.min(0)] }),
      cft: new FormControl<number>(0, { nonNullable: true }),
      rate: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
      amount: new FormControl<number>(0, { nonNullable: true })
    });
    this.lines.push(line);
    this.lineStatesSignal.update((states) => [...states, {
      open: false,
      openUp: false,
      highlightedIndex: 0,
      filtered: this.productsSignal()
    }]);
  }

  removeLine(index: number): void {
    this.lines.removeAt(index);
    this.lineStatesSignal.update((states) => states.filter((_, i) => i !== index));
    if (this.lines.length === 0) {
      this.addLine();
    }
  }

  openSuggestions(index: number): void {
    const state = this.lineStatesSignal()[index];
    if (!state) return;
    this.updateLineState(index, {
      filtered: this.getFilteredProducts(this.lines.at(index).controls.productSearch.value),
      openUp: this.shouldOpenUp(index),
      highlightedIndex: 0,
      open: true
    });
    setTimeout(() => this.ensureHighlightedVisible(index), 0);
  }

  onSearchInput(index: number): void {
    const state = this.lineStatesSignal()[index];
    if (!state) return;

    const query = this.lines.at(index).controls.productSearch.value;
    this.updateLineState(index, {
      filtered: this.getFilteredProducts(query),
      openUp: this.shouldOpenUp(index),
      highlightedIndex: 0,
      open: true
    });
    setTimeout(() => this.ensureHighlightedVisible(index), 0);
  }

  onSearchKeydown(event: KeyboardEvent, index: number): void {
    const state = this.lineStatesSignal()[index];
    if (!state) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!state.open) {
        this.updateLineState(index, {
          open: true,
          openUp: this.shouldOpenUp(index),
          highlightedIndex: 0
        });
        setTimeout(() => this.ensureHighlightedVisible(index), 0);
        return;
      }
      this.updateLineState(index, {
        highlightedIndex: Math.min(state.highlightedIndex + 1, Math.max(0, state.filtered.length - 1))
      });
      this.ensureHighlightedVisible(index);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.updateLineState(index, {
        highlightedIndex: Math.max(state.highlightedIndex - 1, 0)
      });
      this.ensureHighlightedVisible(index);
      return;
    }

    if (event.key === 'Enter') {
      if (state.filtered.length > 0) {
        event.preventDefault();
        const selected = state.filtered[state.highlightedIndex] ?? state.filtered[0];
        this.selectSuggestion(index, selected);
      }
      return;
    }

    if (event.key === 'Escape') {
      this.updateLineState(index, { open: false });
    }
  }

  onEnterAsTab(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const fromRate = target.getAttribute('formcontrolname') === 'rate';
    if (fromRate) {
      event.preventDefault();
      event.stopPropagation();
      const addButton = document.querySelector<HTMLElement>('button[data-add-product-button="true"]');
      addButton?.focus();
      return;
    }

    const onAddProductButton = target.getAttribute('data-add-product-button') === 'true';
    if (onAddProductButton) {
      event.preventDefault();
      event.stopPropagation();
      this.addLine();
      setTimeout(() => this.focusProductSearchInput(this.lines.length - 1), 0);
      return;
    }

    const tag = target.tagName.toLowerCase();
    if (tag === 'textarea') return;

    const form = target.closest('form');
    if (!form) return;

    const focusables = Array.from(
      form.querySelectorAll<HTMLElement>('input, select, textarea, button, [tabindex]:not([tabindex="-1"])')
    ).filter((el) => {
      const input = el as HTMLInputElement;
      const isHiddenInput = input.tagName?.toLowerCase() === 'input' && input.type === 'hidden';
      return !el.hasAttribute('disabled') && el.tabIndex !== -1 && !isHiddenInput && el.offsetParent !== null;
    });

    const currentIndex = focusables.indexOf(target);
    if (currentIndex === -1) return;

    event.preventDefault();
    event.stopPropagation();

    const next = focusables[currentIndex + 1];
    if (next) {
      next.focus();
    } else {
      target.blur();
    }
  }

  selectSuggestion(index: number, product: Product): void {
    const line = this.lines.at(index);
    line.patchValue({
      productSearch: product.name,
      productId: product.id,
      rate: product.rate
    });
    this.onLineValueChange(index);
    this.lineStatesSignal.update((states) =>
      states.map((s, i) => (i === index ? { ...s, open: false } : s))
    );
    setTimeout(() => this.focusLengthInput(index), 0);
  }

  setHighlightedSuggestion(lineIndex: number, suggestionIndex: number): void {
    const state = this.lineStatesSignal()[lineIndex];
    if (!state) return;
    if (state.highlightedIndex === suggestionIndex) return;
    this.updateLineState(lineIndex, { highlightedIndex: suggestionIndex });
  }

  onLineValueChange(index: number): void {
    const line = this.lines.at(index);
    const qty = Number(line.controls.qty.value) || 0;
    const length = Number(line.controls.length.value) || 0;
    const width = Number(line.controls.width.value) || 0;
    const thick = Number(line.controls.thick.value) || 0;
    const cft = this.calculateCft(qty, length, width, thick);
    const rate = Number(line.controls.rate.value) || 0;
    line.controls.cft.setValue(cft, { emitEvent: false });
    line.controls.amount.setValue(cft * rate, { emitEvent: false });
  }

  totalAmount(): number {
    return this.lines.controls.reduce((sum, line) => sum + (Number(line.controls.amount.value) || 0), 0);
  }

  totalQty(): number {
    return this.lines.controls.reduce((sum, line) => sum + (Number(line.controls.qty.value) || 0), 0);
  }

  totalCft(): number {
    const total = this.lines.controls.reduce((sum, line) => sum + (Number(line.controls.cft.value) || 0), 0);
    return Number(total.toFixed(2));
  }

  onSaveBill(): void {
    if (this.saveBillLocked) {
      return;
    }

    if (this.billForm.invalid) {
      this.billForm.markAllAsTouched();
      return;
    }

    const formValue = this.billForm.getRawValue();
    const lines = formValue.lines
      .filter((line) => !!line.productId)
      .map((line) => ({
        productId: line.productId,
        qty: Number(line.qty) || 0,
        length: Number(line.length) || 0,
        width: Number(line.width) || 0,
        thick: Number(line.thick) || 0,
        cft: Number(line.cft) || 0,
        rate: Number(line.rate) || 0,
        amount: Number(line.amount) || 0
      }));

    if (lines.length === 0) {
      alert('Select at least one product.');
      return;
    }

    const headerData: Omit<BillSummary, 'id'> = {
      billno: formValue.billno,
      billdate: formValue.billdate,
      tab: 'Sale Bill',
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
        this.loadSaleRegister();
        this.showPostSavePrintModal = true;
      },
      error: (err: unknown) => {
        this.saveBillLocked = false;
        const message = err instanceof Error ? err.message : 'Unknown error';
        alert(`Save failed: ${message}`);
      }
    });
  }

  onGenerateReport(): void {
    const formValue = this.reportForm.getRawValue();
    const fromDate = formValue.fromDate?.trim();
    const toDate = formValue.toDate?.trim();
    const customer = formValue.customer?.trim().toLowerCase();
    const productId = formValue.productId?.trim();
    const type = formValue.type;

    this.billSummaryRowsSignal.set([]);
    this.productSummaryRowsSignal.set([]);
    this.productDetailRowsSignal.set([]);

    const bills = this.saleRegisterSignal().filter((bill) => {
      const d = this.normalizeDate(bill.billdate);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      if (customer && bill.customer.toLowerCase() !== customer) return false;
      return true;
    });

    if (bills.length === 0) {
      return;
    }

    if (type === 'BillSummary') {
      this.billSummaryRowsSignal.set(
        bills.map((b) => ({
          billno: b.billno,
          billdate: b.billdate,
          customer: b.customer,
          totalamt: b.total
        }))
      );
      return;
    }

    this.reportLoading.set(true);

    const requests = bills
      .filter((b) => !!b.id)
      .map((bill) =>
        this.pbService.getSalesDetailsByBillId$(bill.id as string, bill.billno).pipe(
          map((details) => ({ bill, details }))
        )
      );

    (requests.length > 0 ? forkJoin(requests) : of([])).subscribe({
      next: (bundle) => {
        const allDetails = bundle.flatMap((x) => {
          const matched = productId ? x.details.filter((d) => d.product_id === productId) : x.details;
          return matched.map((d) => ({
            billno: x.bill.billno,
            billdate: x.bill.billdate,
            customer: x.bill.customer,
            product: d.product_name || this.getProductName(d.product_id),
            qty: d.qty,
            free: d.free_qty,
            amount: d.amount
          }));
        });

        if (type === 'ProductDetail') {
          this.productDetailRowsSignal.set(
            allDetails.map((x) => ({
              billno: x.billno,
              billdate: x.billdate,
              customer: x.customer,
              product: x.product,
              qty: x.qty,
              free: x.free,
              amount: x.amount
            }))
          );
        } else {
          const grouped = new Map<string, ProductSummaryReportRow>();
          allDetails.forEach((x) => {
            const curr = grouped.get(x.product) ?? { product: x.product, qty: 0, free: 0, amount: 0 };
            curr.qty += x.qty;
            curr.free += x.free;
            curr.amount += x.amount;
            grouped.set(x.product, curr);
          });
          this.productSummaryRowsSignal.set(
            Array.from(grouped.values()).sort((a, b) => a.product.localeCompare(b.product))
          );
        }

        this.reportLoading.set(false);
      },
      error: () => {
        this.reportLoading.set(false);
      }
    });
  }

  editRegister(item: BillSummary): void {
    if (!item.id) return;

    // Cancel any in-flight initializeNewBill() response to avoid overwriting edited rows.
    this.initSequence++;
    this.editingRegisterId = item.id;
    this.showPostSavePrintModal = false;
    this.billForm.patchValue({
      billno: item.billno,
      billdate: this.normalizeDate(item.billdate),
      customer: item.customer
    });
    this.setTab('sale_bill');

    this.pbService.getSalesDetailsByBillId$(item.id, item.billno).subscribe((details) => {
      setTimeout(() => {
        this.lines.clear();
        this.lineStatesSignal.set([]);

        if (details.length === 0) {
          this.addLine();
          return;
        }

        details.forEach((detail) => {
          this.addLine();
          const idx = this.lines.length - 1;
          const line = this.lines.at(idx);
          line.patchValue({
            productSearch: detail.product_name || this.getProductName(detail.product_id),
            productId: detail.product_id,
            qty: detail.qty,
            length: Number(detail.length ?? 0),
            width: Number(detail.width ?? 0),
            thick: Number(detail.thick ?? 0),
            cft: Number(detail.cft ?? 0),
            rate: detail.rate,
            amount: detail.amount
          });
          this.onLineValueChange(idx);
        });
      }, 0);
    });
  }

  deleteRegister(item: BillSummary): void {
    if (!item.id) return;
    if (!confirm(`Delete bill #${item.billno}?`)) return;

    this.pbService.deleteBillSummary$(item.id).subscribe({
      next: () => {
        if (this.editingRegisterId === item.id) {
          this.initializeNewBill();
        }
        this.loadSaleRegister();
      },
      error: (err: Error) => alert(err.message)
    });
  }

  printRegister(item: BillSummary): void {
    this.openRegisterPrintable(item, 'print');
  }

  exportRegisterBill(item: BillSummary): void {
    this.openRegisterPrintable(item, 'pdf');
  }

  onPrintPageSizeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement | null)?.value;
    this.printPageSize = value === 'A3' ? 'A3' : 'A4';
  }

  onPrintDocumentTypeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement | null)?.value as PrintDocumentType | undefined;
    const allowedTypes: PrintDocumentType[] = ['cuttinglist', 'asperestimate', 'forestbill', 'novat', 'noitem', 'estimatebook'];
    this.printDocumentType = value && allowedTypes.includes(value) ? value : 'asperestimate';
  }

  printCurrentBill(): void {
    this.openCurrentBillPrintable('print');
  }

  exportCurrentBillPdf(): void {
    this.openCurrentBillPrintable('pdf');
  }

  exitPostSaveModal(): void {
    this.saveBillLocked = false;
    this.showPostSavePrintModal = false;
    this.initializeNewBill();
  }

  private saveBillWithRetry(
    headerData: Omit<BillSummary, 'id'>,
    lines: Array<{ productId: string; qty: number; length: number; width: number; thick: number; cft: number; rate: number; amount: number }>,
    attempt = 0
  ): Observable<unknown> {
    return this.pbService.createBillSummary(headerData).pipe(
      switchMap((billRes) => {
        if (!billRes.id) {
          throw new Error('Header save failed: missing bill id');
        }

        const billId = billRes.id as string;
        const createdDetailIds: string[] = [];

        return from(lines).pipe(
          concatMap((line) => {
            const product = this.productsSignal().find((p) => p.id === line.productId);
            const detailData: Omit<SalesDetail, 'id'> = {
              bill_id: billId,
              product_id: line.productId,
              product_name: product?.name || 'Unknown Product',
              stock: product?.stock || 0,
              rate: line.rate,
              qty: line.qty,
              length: line.length,
              width: line.width,
              thick: line.thick,
              cft: line.cft,
              free_qty: 0,
              amount: line.amount
            };

            return this.pbService.createSalesDetail(detailData).pipe(
              map((saved) => {
                if (saved.id) createdDetailIds.push(saved.id);
                return saved;
              })
            );
          }),
          toArray(),
          catchError((detailErr) =>
            this.rollbackCreateBill$(billId, createdDetailIds).pipe(
              switchMap(() => throwError(() => detailErr))
            )
          )
        );
      }),
      catchError((err: unknown) => {
        const httpErr = err as HttpErrorResponse;
        const duplicateBillNo = httpErr?.status === 400 && httpErr?.error?.data?.billno?.code === 'validation_not_unique';

        if (duplicateBillNo && attempt < 2) {
          return this.pbService.getMaxBillNo$().pipe(
            switchMap((maxNo) => {
              const retryBillNo = String((maxNo || 0) + 1).padStart(6, '0');
              this.billForm.patchValue({ billno: retryBillNo });
              return this.saveBillWithRetry({ ...headerData, billno: retryBillNo }, lines, attempt + 1);
            })
          );
        }

        return throwError(() => {
          if (duplicateBillNo) return new Error('Bill number already exists. Please try again.');
          return new Error(httpErr?.error?.message || httpErr?.message || 'Save failed.');
        });
      })
    );
  }

  private rollbackCreateBill$(billId: string, detailIds: string[]): Observable<unknown> {
    const deleteDetails$ =
      detailIds.length > 0
        ? forkJoin(detailIds.map((id) => this.pbService.deleteSalesDetail$(id).pipe(catchError(() => of(void 0)))))
        : of([]);

    return deleteDetails$.pipe(
      switchMap(() => this.pbService.deleteBillSummary$(billId).pipe(catchError(() => of(void 0))))
    );
  }

  private replaceBillDetails$(
    billId: string,
    billNo: string,
    lines: Array<{ productId: string; qty: number; length: number; width: number; thick: number; cft: number; rate: number; amount: number }>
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
              const product = this.productsSignal().find((p) => p.id === line.productId);
              const detailData: Omit<SalesDetail, 'id'> = {
                bill_id: billId,
                product_id: line.productId,
                product_name: product?.name || 'Unknown Product',
                stock: product?.stock || 0,
                rate: line.rate,
                qty: line.qty,
                length: line.length,
                width: line.width,
                thick: line.thick,
                cft: line.cft,
                free_qty: 0,
                amount: line.amount
              };
              return this.pbService.createSalesDetail(detailData);
            });

            return createRequests.length > 0 ? forkJoin(createRequests) : of([]);
          })
        );
      })
    );
  }

  private openRegisterPrintable(item: BillSummary, mode: 'print' | 'pdf'): void {
    if (!item.id) return;

    this.pbService.getSalesDetailsByBillId$(item.id, item.billno).subscribe((details) => {
      const rows = details
        .map(
          (d) => `
            <tr>
              <td>${d.product_name || this.getProductName(d.product_id)}</td>
              <td style="text-align:center">${d.qty}</td>
              <td style="text-align:center">${Number(d.length ?? 0).toFixed(2)}</td>
              <td style="text-align:center">${Number(d.width ?? 0).toFixed(2)}</td>
              <td style="text-align:center">${Number(d.thick ?? 0).toFixed(2)}</td>
              <td style="text-align:center">${Number(d.cft ?? 0).toFixed(3)}</td>
              <td style="text-align:center">${d.free_qty}</td>
              <td style="text-align:center">${d.rate.toFixed(2)}</td>
              <td style="text-align:right">${d.amount.toFixed(2)}</td>
            </tr>
          `
        )
        .join('');

      const win = window.open('', '_blank', 'width=900,height=800');
      if (!win) return;

      win.document.write(`
        <html>
          <head>
            <title>Bill ${item.billno}</title>
            <style>
              @page { size: ${this.printPageSize} portrait; margin: 10mm; }
              body { font-family: Arial, sans-serif; color:#111; padding: 16px; }
              table { width: 100%; border-collapse: collapse; margin-top: 10px; }
              th, td { border: 1px solid #d1d5db; padding: 8px; font-size: 12px; }
              th { background: #f3f4f6; text-transform: uppercase; }
              .meta div { margin: 2px 0; }
              .total { margin-top: 10px; text-align: right; font-weight: bold; font-size: 16px; }
            </style>
          </head>
          <body>
            <h2>EWood Bill</h2>
            <div class="meta">
              <div><strong>Bill No:</strong> ${item.billno}</div>
              <div><strong>Date:</strong> ${item.billdate}</div>
              <div><strong>Customer:</strong> ${item.customer}</div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Length</th>
                  <th>Width</th>
                  <th>Thick</th>
                  <th>CFT</th>
                  <th>Free</th>
                  <th>Rate</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="total">Total: ${item.total.toFixed(2)}</div>
          </body>
        </html>
      `);
      win.document.close();
      win.focus();
      win.print();
      if (mode === 'pdf') {
        // same print dialog; choose Save as PDF
      }
    });
  }

  private openCurrentBillPrintable(mode: 'print' | 'pdf'): void {
    if (this.printDocumentType !== 'asperestimate') {
      this.openCurrentBillPrintableFromBillView(mode, this.printDocumentType);
      return;
    }

    const formValue = this.billForm.getRawValue();
    const printableLines = formValue.lines
      .filter((line) => !!line.productId)
      .map((line) => {
        const product = this.productsSignal().find((p) => p.id === line.productId);
        const qty = Number(line.qty) || 0;
        const length = Number(line.length) || 0;
        const width = Number(line.width) || 0;
        const thick = Number(line.thick) || 0;
        const cft = Number(line.cft) || this.calculateCft(qty, length, width, thick);
        const rate = Number(line.rate) || 0;
        const amount = Number(line.amount) || cft * rate;
        return {
          productName: product?.name || line.productSearch || 'Unknown Product',
          qty,
          length,
          width,
          thick,
          cft,
          freeQty: 0,
          rate,
          amount
        };
      });

    if (printableLines.length === 0) {
      alert('Select at least one product before print/export.');
      return;
    }

    const rows = printableLines
      .map(
        (d) => `
            <tr>
              <td>${d.productName}</td>
              <td style="text-align:center">${d.qty}</td>
              <td style="text-align:center">${d.length.toFixed(2)}</td>
              <td style="text-align:center">${d.width.toFixed(2)}</td>
              <td style="text-align:center">${d.thick.toFixed(2)}</td>
              <td style="text-align:center">${d.cft.toFixed(3)}</td>
              <td style="text-align:center">${d.freeQty}</td>
              <td style="text-align:center">${d.rate.toFixed(2)}</td>
              <td style="text-align:right">${d.amount.toFixed(2)}</td>
            </tr>
          `
      )
      .join('');

    const win = window.open('', '_blank', 'width=900,height=800');
    if (!win) return;

    win.document.write(`
      <html>
        <head>
          <title>Bill ${formValue.billno}</title>
          <style>
            @page { size: ${this.printPageSize} portrait; margin: 10mm; }
            body { font-family: Arial, sans-serif; color:#111; padding: 16px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #d1d5db; padding: 8px; font-size: 12px; }
            th { background: #f3f4f6; text-transform: uppercase; }
            .meta div { margin: 2px 0; }
            .total { margin-top: 10px; text-align: right; font-weight: bold; font-size: 16px; }
          </style>
        </head>
        <body>
          <h2>EWood Bill</h2>
          <div class="meta">
            <div><strong>Bill No:</strong> ${formValue.billno}</div>
            <div><strong>Date:</strong> ${formValue.billdate}</div>
            <div><strong>Customer:</strong> ${formValue.customer}</div>
            <div><strong>Page Size:</strong> ${this.printPageSize}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Qty</th>
                <th>Length</th>
                <th>Width</th>
                <th>Thick</th>
                <th>CFT</th>
                <th>Free</th>
                <th>Rate</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="total">Total: ${this.totalAmount().toFixed(2)}</div>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
    if (mode === 'pdf') {
      // same print dialog; choose Save as PDF
    }
  }

  private openCurrentBillPrintableFromBillView(mode: 'print' | 'pdf', documentType: Exclude<PrintDocumentType, 'asperestimate'>): void {
    const formValue = this.billForm.getRawValue();
    const billNo = String(formValue.billno ?? '').trim();

    if (!billNo) {
      alert('Bill number is missing.');
      return;
    }

    this.pbService.getBillViewByBillNo$(billNo).subscribe((rowsData) => {
      if (rowsData.length === 0) {
        alert('No bill_view rows found for selected bill.');
        return;
      }

      const rows = rowsData
        .map(
          (d) => `
            <tr>
              <td style="text-align:center">${d.thick.toFixed(2)}</td>
              <td style="text-align:center">${d.length.toFixed(2)}</td>
              <td style="text-align:center">${d.width.toFixed(2)}</td>
              <td style="text-align:center">${d.qty.toFixed(2)}</td>
              <td style="text-align:center">${d.cft.toFixed(3)}</td>
              <td style="text-align:center">${d.rate.toFixed(2)}</td>
              <td style="text-align:right">${d.amount.toFixed(2)}</td>
            </tr>
          `
        )
        .join('');

      const totalAmount = rowsData.reduce((sum, row) => sum + row.amount, 0);
      const billMeta = rowsData[0];
      this.openBillViewPrintableWindow(mode, documentType, billMeta, rows, totalAmount);
    });
  }

  private openBillViewPrintableWindow(
    mode: 'print' | 'pdf',
    documentType: Exclude<PrintDocumentType, 'asperestimate'>,
    billMeta: BillViewRow,
    rows: string,
    totalAmount: number
  ): void {
    const win = window.open('', '_blank', 'width=900,height=800');
    if (!win) return;

    win.document.write(`
      <html>
        <head>
          <title>${this.getPrintDocumentLabel(documentType)} ${billMeta.billno}</title>
          <style>
            @page { size: ${this.printPageSize} portrait; margin: 10mm; }
            body { font-family: Arial, sans-serif; color:#111; padding: 16px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #d1d5db; padding: 8px; font-size: 12px; }
            th { background: #f3f4f6; text-transform: uppercase; }
            .meta div { margin: 2px 0; }
            .total { margin-top: 10px; text-align: right; font-weight: bold; font-size: 16px; }
          </style>
        </head>
        <body>
          <h2>${this.getPrintDocumentLabel(documentType)}</h2>
          <div class="meta">
            <div><strong>Bill No:</strong> ${billMeta.billno}</div>
            <div><strong>Date:</strong> ${billMeta.billdate || this.billForm.controls.billdate.value}</div>
            <div><strong>Customer:</strong> ${billMeta.customer || this.billForm.controls.customer.value}</div>
            <div><strong>Page Size:</strong> ${this.printPageSize}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Thick</th>
                <th>Length</th>
                <th>Width</th>
                <th>Qty</th>
                <th>CFT</th>
                <th>Rate</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="total">Total: ${totalAmount.toFixed(2)}</div>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
    if (mode === 'pdf') {
      // same print dialog; choose Save as PDF
    }
  }

  private getPrintDocumentLabel(documentType: Exclude<PrintDocumentType, 'asperestimate'>): string {
    const labels: Record<Exclude<PrintDocumentType, 'asperestimate'>, string> = {
      cuttinglist: 'Cutting List',
      forestbill: 'Forest Bill',
      novat: 'No VAT Bill',
      noitem: 'No Item Bill',
      estimatebook: 'Estimate Book'
    };
    return labels[documentType];
  }

  private getFilteredProducts(query: string): Product[] {
    const q = query.trim().toLowerCase();
    const all = this.productsSignal();
    if (!q) return all;
    return all
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.barcode ?? '').toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          String(p.stock).includes(q) ||
          String(p.rate).includes(q)
      );
  }

  private calculateCft(qty: number, length: number, width: number, thick: number): number {
    const value = (qty * length * width * thick) / 144;
    return Number.isFinite(value) ? Number(value.toFixed(2)) : 0;
  }

  private normalizeDate(value: string): string {
    const isoMatch = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) return isoMatch[1];
    const dt = new Date(value);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString().split('T')[0];
    }
    return value;
  }

  private getProductName(productId: string): string {
    return this.productsSignal().find((p) => p.id === productId)?.name ?? 'Unknown Product';
  }

  private ensureHighlightedVisible(lineIndex: number): void {
    const state = this.lineStatesSignal()[lineIndex];
    if (!state || state.highlightedIndex < 0) return;

    const row = document.getElementById(`suggestion-${lineIndex}-${state.highlightedIndex}`);
    row?.scrollIntoView({ block: 'nearest' });
  }

  private shouldOpenUp(lineIndex: number): boolean {
    const searchInput = document.getElementById(`product-search-${lineIndex}`) as HTMLInputElement | null;
    const tableWrap = searchInput?.closest('.lines-table-wrap') as HTMLElement | null;
    if (!searchInput || !tableWrap) {
      return lineIndex >= 9;
    }

    const inputRect = searchInput.getBoundingClientRect();
    const wrapRect = tableWrap.getBoundingClientRect();

    const spaceBelow = wrapRect.bottom - inputRect.bottom;
    const spaceAbove = inputRect.top - wrapRect.top;
    const panelHeight = 220;

    return spaceBelow < panelHeight && spaceAbove > spaceBelow;
  }

  private focusQtyInput(lineIndex: number): void {
    const qtyInput = document.getElementById(`qty-input-${lineIndex}`) as HTMLInputElement | null;
    qtyInput?.focus();
    qtyInput?.select();
  }

  private focusLengthInput(lineIndex: number): void {
    const el = document.getElementById(`length-input-${lineIndex}`) as HTMLInputElement | null;
    if (!el) return;

    try {
      el.focus();
      // Prefer native select if available
      if (typeof el.select === 'function') {
        el.select();
        // Ensure selection range set when supported
        if (typeof el.setSelectionRange === 'function') {
          el.setSelectionRange(0, (el.value ?? '').length);
        }
        return;
      }
    } catch (e) {
      // ignore and fallback
    }

    // Fallback for inputs (e.g., type=number) that don't support select/setSelectionRange reliably:
    const originalType = el.type;
    try {
      el.type = 'text';
      el.focus();
      el.select?.();
      if (typeof el.setSelectionRange === 'function') {
        el.setSelectionRange(0, (el.value ?? '').length);
      }
    } finally {
      el.type = originalType;
    }
  }

  onLengthEnter(event: Event, index: number): void {
    event.preventDefault();
    event.stopPropagation();
    // Move focus to width input without copying values
    setTimeout(() => this.selectEntireInputById(`width-input-${index}`), 0);
  }

  private focusProductSearchInput(lineIndex: number): void {
    const searchInput = document.getElementById(`product-search-${lineIndex}`) as HTMLInputElement | null;
    searchInput?.focus();
    searchInput?.select();
  }

  onFieldFocus(field: 'length' | 'width' | 'thick' | 'qty' | 'rate', lineIndex: number): void {
    this.selectEntireInputById(`${field}-input-${lineIndex}`);
  }

  private selectEntireInputById(id: string): void {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (!el) return;

    try {
      // Try native selection first
      if (typeof el.select === 'function') {
        // ensure focus then select
        el.focus();
        el.select();
        if (typeof el.setSelectionRange === 'function') {
          el.setSelectionRange(0, (el.value ?? '').length);
        }
        return;
      }
    } catch (e) {
      // fallthrough to fallback
    }

    // Fallback: temporarily change type to text for number inputs
    const originalType = el.type;
    try {
      el.type = 'text';
      el.focus();
      el.select?.();
      if (typeof el.setSelectionRange === 'function') {
        el.setSelectionRange(0, (el.value ?? '').length);
      }
    } finally {
      el.type = originalType;
    }
  }

  private updateLineState(index: number, patch: Partial<LineState>): void {
    this.lineStatesSignal.update((states) =>
      states.map((s, i) => (i === index ? { ...s, ...patch } : s))
    );
  }
}
