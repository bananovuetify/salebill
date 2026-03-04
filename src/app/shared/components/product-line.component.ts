import { Component, EventEmitter, Input, Output, Signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Product } from '../models/product.model';

type ProductLineFormGroup = FormGroup<{
  productId: FormControl<string>;
  stock: FormControl<number>;
  rate: FormControl<number>;
  qty: FormControl<number>;
  freeQty: FormControl<number>;
}>;

@Component({
  selector: 'app-product-line',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  host: {
    class: 'product-line-host'
  },
  template: `
    <ng-container [formGroup]="lineForm">
      <td class="text-center text-body-secondary fw-semibold">{{ srNo }}</td>
      <td>
        <select formControlName="productId" class="form-select form-select-sm w-100" (change)="onProductChange()">
          <option value="">-- Select Product --</option>
          <option *ngFor="let p of products()" [value]="p.id">{{ p.name }}</option>
        </select>
      </td>
      <td class="text-center">{{ lineForm.controls.stock.value || '-' }}</td>
      <td>
        <input
          type="number"
          step="0.01"
          formControlName="rate"
          class="form-control form-control-sm text-center w-100"
          min="0"
        />
      </td>
      <td>
        <input
          type="number"
          formControlName="qty"
          class="form-control form-control-sm text-center w-100"
          min="0"
          required
        />
      </td>
      <td>
        <input
          type="number"
          formControlName="freeQty"
          class="form-control form-control-sm text-center w-100"
          min="0"
          placeholder="0"
        />
      </td>
      <td class="text-end fw-medium">{{ lineAmount() | currency:'INR':'symbol':'1.0-2' }}</td>
      <td class="text-center">
        <button
          type="button"
          class="btn btn-sm btn-outline-danger action-delete-btn"
          (click)="remove.emit()"
          aria-label="Delete product line"
          title="Delete line"
        >
          Delete
        </button>
      </td>
    </ng-container>
  `,
  styles: [
    `
      :host {
        display: contents;
      }

      .action-delete-btn {
        min-width: 74px;
      }
    `
  ]
})
export class ProductLineComponent {
  @Input() srNo = 1;
  @Input({ required: true }) lineForm!: ProductLineFormGroup;
  @Input({ required: true }) products!: Signal<Product[]>;
  @Output() remove = new EventEmitter<void>();

  lineAmount(): number {
    return this.lineForm.controls.rate.value * this.lineForm.controls.qty.value;
  }

  onProductChange() {
    const productId = this.lineForm.controls.productId.value;
    const product = this.products().find(p => p.id === productId);

    if (product) {
      this.lineForm.patchValue({
        stock: product.stock,
        rate: product.rate
      });
    } else {
      this.lineForm.patchValue({ stock: 0, rate: 0 });
    }
  }
}
