import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { forkJoin, map, of } from 'rxjs';
import { PbService } from '../../core/pb.service';
import { BillSummary } from '../../shared/models/bill-summary.model';
import { SalesDetail } from '../../shared/models/sales-detail.model';

type DayEndFormGroup = FormGroup<{
  date: FormControl<string>;
}>;

@Component({
  selector: 'app-dayendjob',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="card border-0 shadow-sm mt-3">
      <div class="card-header bg-white py-3">
        <h5 class="mb-0">Day End Job</h5>
      </div>
      <div class="card-body p-4">
        <form [formGroup]="form" class="row g-3">
          <div class="col-md-4">
            <label class="form-label fw-semibold">Date</label>
            <input type="date" class="form-control" formControlName="date" />
          </div>
          <div class="col-md-3 d-flex align-items-end">
            <button type="button" class="btn btn-primary w-100" (click)="generateDayBillsPdf()">
              Generate PDF
            </button>
          </div>
        </form>
      </div>
    </div>
  `
})
export class DayEndJobComponent implements OnInit {
  private pbService = inject(PbService);

  form: DayEndFormGroup = new FormGroup({
    date: new FormControl<string>(new Date().toISOString().split('T')[0], { nonNullable: true })
  });

  ngOnInit(): void {}

  generateDayBillsPdf(): void {
    const selectedDate = this.form.controls.date.value;
    if (!selectedDate) return;

    this.pbService.getSaleRegister$().subscribe((bills) => {
      const todayBills = bills.filter((b) => this.normalizeDate(b.billdate) === selectedDate);
      if (todayBills.length === 0) {
        alert(`No bills found for ${selectedDate}.`);
        return;
      }

      const requests = todayBills
        .filter((b) => !!b.id)
        .map((bill) =>
          this.pbService.getSalesDetailsByBillId$(bill.id as string, bill.billno).pipe(
            map((details) => ({ bill, details }))
          )
        );

      (requests.length > 0 ? forkJoin(requests) : of([])).subscribe({
        next: (bundle) => this.openDayEndPrintable(selectedDate, bundle),
        error: (err: Error) => alert(err.message)
      });
    });
  }

  private openDayEndPrintable(
    selectedDate: string,
    data: Array<{ bill: BillSummary; details: SalesDetail[] }>
  ): void {
    const sections = data
      .map(({ bill, details }) => {
        const rows = details
          .map(
            (d) => `
            <tr>
              <td>${d.product_name}</td>
              <td style="text-align:center">${d.qty}</td>
              <td style="text-align:center">${d.free_qty}</td>
              <td style="text-align:center">${d.rate.toFixed(2)}</td>
              <td style="text-align:right">${d.amount.toFixed(2)}</td>
            </tr>
          `
          )
          .join('');

        return `
          <section class="bill">
            <h3>Bill #${bill.billno}</h3>
            <div><strong>Date:</strong> ${bill.billdate}</div>
            <div><strong>Customer:</strong> ${bill.customer}</div>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Free</th>
                  <th>Rate</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="total">Total: ${bill.total.toFixed(2)}</div>
          </section>
        `;
      })
      .join('');

    const win = window.open('', '_blank', 'width=1024,height=860');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Day End Bills ${selectedDate}</title>
          <style>
            @page { size: A4; margin: 12mm; }
            body { font-family: Arial, sans-serif; color: #111; }
            h2 { margin: 0 0 10px; }
            .bill { 
              margin-bottom: 16px;
              page-break-after: always;
              break-after: page;
            }
            .bill + .bill {
              page-break-before: always;
              break-before: page;
            }
            .bill:last-child {
              page-break-after: auto;
              break-after: auto;
            }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th, td { border: 1px solid #d1d5db; padding: 6px; font-size: 12px; }
            th { background: #f3f4f6; text-transform: uppercase; }
            .total { margin-top: 8px; text-align: right; font-weight: bold; }
          </style>
        </head>
        <body>
          <h2>Day End Report - ${selectedDate}</h2>
          ${sections}
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  }

  private normalizeDate(value: string): string {
    const isoMatch = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) return isoMatch[1];
    const dt = new Date(value);
    if (!Number.isNaN(dt.getTime())) return dt.toISOString().split('T')[0];
    return value;
  }
}
