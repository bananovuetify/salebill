import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, catchError, forkJoin, of, switchMap, throwError } from 'rxjs';
import { PbService } from '../../core/pb.service';
import { ProductGroup } from '../../shared/models/product-group.model';

type ProductGroupFormGroup = FormGroup<{
  groupno: FormControl<number>;
  groupname: FormControl<string>;
}>;

@Component({
  selector: 'app-productgroup',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="card border-0 shadow-sm mt-4">
      <div class="card-body p-4">
        <h5 class="mb-3">Product Groups</h5>

        <ul class="nav nav-pills mb-3">
          <li class="nav-item">
            <button
              type="button"
              class="nav-link"
              [class.active]="activeTab === 'listing'"
              (click)="setTab('listing')"
            >
              Group Listing
            </button>
          </li>
          <li class="nav-item">
            <button
              type="button"
              class="nav-link"
              [class.active]="activeTab === 'crud'"
              (click)="setTab('crud')"
            >
              Group CRUD
            </button>
          </li>
        </ul>

        <div *ngIf="activeTab === 'listing'" class="table-responsive border rounded-3">
          <div class="d-flex justify-content-end gap-2 p-2 border-bottom bg-light-subtle">
            <button type="button" class="btn btn-sm btn-outline-success" (click)="exportGroupsXls()">Export XLS</button>
            <button type="button" class="btn btn-sm btn-outline-primary" (click)="triggerImportXls()">Import XLS</button>
            <input #xlsInput type="file" accept=".xls,.xlsx" class="d-none" (change)="onImportXls($event)" />
          </div>
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th class="text-end" style="width: 120px;">Group No</th>
                <th>Group Name</th>
                <th style="width: 170px;">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let g of groupsSignal()">
                <td class="text-end">{{ g.groupno }}</td>
                <td>{{ g.groupname }}</td>
                <td>
                  <button type="button" class="btn btn-sm btn-outline-primary me-2" (click)="startEditGroup(g)">
                    Edit
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteGroup(g)">
                    Delete
                  </button>
                </td>
              </tr>
              <tr *ngIf="groupsSignal().length === 0">
                <td colspan="3" class="text-center text-body-secondary py-4">No product groups found.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <form *ngIf="activeTab === 'crud'" [formGroup]="groupForm" (ngSubmit)="saveGroup()" novalidate class="row g-3">
          <div class="col-md-3">
            <label class="form-label fw-semibold">Group No</label>
            <input type="number" class="form-control" formControlName="groupno" readonly />
          </div>
          <div class="col-md-7">
            <label class="form-label fw-semibold">Group Name *</label>
            <input
              type="text"
              class="form-control"
              formControlName="groupname"
              [class.is-invalid]="groupForm.controls.groupname.invalid && groupForm.controls.groupname.touched"
              placeholder="Enter group name"
            />
            <div class="invalid-feedback">Group name is required.</div>
          </div>
          <div class="col-md-2 d-flex align-items-end gap-2">
            <button type="submit" class="btn btn-primary w-100">{{ editingGroupId ? 'Update' : 'Add' }}</button>
            <button *ngIf="editingGroupId" type="button" class="btn btn-light border" (click)="cancelEditGroup()">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  `
})
export class ProductGroupComponent implements OnInit {
  private pbService = inject(PbService);
  @ViewChild('xlsInput') xlsInput?: ElementRef<HTMLInputElement>;

  activeTab: 'listing' | 'crud' = 'listing';
  editingGroupId: string | null = null;
  groupsSignal = signal<ProductGroup[]>([]);

  groupForm: ProductGroupFormGroup = new FormGroup({
    groupno: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    groupname: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] })
  });

  ngOnInit(): void {
    this.loadGroups();
    this.prepareNewGroupNo();
  }

  setTab(tab: 'listing' | 'crud'): void {
    this.activeTab = tab;
  }

  loadGroups(): void {
    this.pbService.getProductGroups$().subscribe((groups) => this.groupsSignal.set(groups));
  }

  private prepareNewGroupNo(): void {
    this.pbService.getMaxProductGroupNo$().subscribe((maxNo) => {
      this.groupForm.patchValue({
        groupno: (maxNo || 0) + 1,
        groupname: ''
      });
      this.editingGroupId = null;
    });
  }

  saveGroup(): void {
    if (this.groupForm.invalid) {
      this.groupForm.markAllAsTouched();
      return;
    }

    const payload: Omit<ProductGroup, 'id'> = this.groupForm.getRawValue();

    const request$ = this.editingGroupId
      ? this.pbService.updateProductGroup$(this.editingGroupId, payload)
      : this.createGroupWithRetry(payload);

    request$.subscribe({
      next: () => {
        this.loadGroups();
        this.prepareNewGroupNo();
        this.activeTab = 'listing';
      },
      error: (err: unknown) => {
        const message = err instanceof Error ? err.message : 'Save failed';
        alert(message);
      }
    });
  }

  private createGroupWithRetry(data: Omit<ProductGroup, 'id'>, attempt = 0): Observable<ProductGroup> {
    return this.pbService.createProductGroup$(data).pipe(
      catchError((err: unknown) => {
        const httpErr = err as HttpErrorResponse;
        const duplicateGroupNo = httpErr?.status === 400 && httpErr?.error?.data?.groupno?.code === 'validation_not_unique';
        const duplicateGroupName =
          httpErr?.status === 400 && httpErr?.error?.data?.groupname?.code === 'validation_not_unique';

        if (duplicateGroupNo && attempt < 3) {
          return this.pbService.getMaxProductGroupNo$().pipe(
            switchMap((maxNo) => this.createGroupWithRetry({ ...data, groupno: (maxNo || 0) + 1 }, attempt + 1))
          );
        }

        return throwError(() => {
          if (duplicateGroupName) return new Error('Group name already exists.');
          if (duplicateGroupNo) return new Error('Group number already exists. Please retry.');
          return new Error(httpErr?.error?.message || httpErr?.message || 'Product group save failed.');
        });
      })
    );
  }

  startEditGroup(group: ProductGroup): void {
    this.editingGroupId = group.id;
    this.groupForm.setValue({
      groupno: group.groupno,
      groupname: group.groupname
    });
    this.activeTab = 'crud';
  }

  cancelEditGroup(): void {
    this.prepareNewGroupNo();
  }

  deleteGroup(group: ProductGroup): void {
    if (!confirm(`Delete group "${group.groupname}"?`)) return;
    this.pbService.deleteProductGroup$(group.id).subscribe({
      next: () => {
        if (this.editingGroupId === group.id) {
          this.cancelEditGroup();
        }
        this.loadGroups();
      },
      error: (err: Error) => alert(err.message)
    });
  }

  exportGroupsXls(): void {
    import('xlsx').then((XLSX) => {
      const rows = this.groupsSignal().map((g) => ({
        id: g.id,
        groupno: g.groupno,
        groupname: g.groupname
      }));
      const sheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'ProductGroups');
      XLSX.writeFile(workbook, 'productgroups.xlsx');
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
            groupno: Number(row['groupno'] ?? row['GroupNo'] ?? row['groupNo'] ?? 0),
            groupname: String(row['groupname'] ?? row['GroupName'] ?? row['group'] ?? '').trim()
          }))
          .filter((row) => row.groupname.length > 0);

        if (rows.length === 0) {
          alert('No valid rows found. Expected: id(optional), groupno(optional), groupname.');
          input.value = '';
          return;
        }

        const current = this.groupsSignal();
        const usedGroupNos = new Set<number>(current.map((g) => g.groupno).filter((n) => Number.isFinite(n) && n > 0));
        let runningMaxGroupNo = usedGroupNos.size > 0 ? Math.max(...Array.from(usedGroupNos)) : 0;

        const nextUniqueGroupNo = (): number => {
          runningMaxGroupNo += 1;
          while (usedGroupNos.has(runningMaxGroupNo)) {
            runningMaxGroupNo += 1;
          }
          usedGroupNos.add(runningMaxGroupNo);
          return runningMaxGroupNo;
        };

        const requests = rows.map((row) => {
          const existingById = row.id ? current.find((g) => g.id === row.id) : undefined;
          const existingByName = current.find((g) => g.groupname.toLowerCase() === row.groupname.toLowerCase());
          const existing = existingById ?? existingByName;

          if (existing) {
            // Reserve a unique groupno for updates too (excluding own current number first).
            usedGroupNos.delete(existing.groupno);
            let targetGroupNo = existing.groupno;
            if (row.groupno > 0 && !usedGroupNos.has(row.groupno)) {
              targetGroupNo = row.groupno;
              usedGroupNos.add(targetGroupNo);
              if (targetGroupNo > runningMaxGroupNo) {
                runningMaxGroupNo = targetGroupNo;
              }
            } else {
              targetGroupNo = usedGroupNos.has(existing.groupno) ? nextUniqueGroupNo() : existing.groupno;
              usedGroupNos.add(targetGroupNo);
            }

            const payload: Omit<ProductGroup, 'id'> = {
              groupno: targetGroupNo,
              groupname: row.groupname
            };
            return this.pbService.updateProductGroup$(existing.id, payload);
          }

          let targetGroupNo = row.groupno;
          if (!(targetGroupNo > 0) || usedGroupNos.has(targetGroupNo)) {
            targetGroupNo = nextUniqueGroupNo();
          } else {
            usedGroupNos.add(targetGroupNo);
            if (targetGroupNo > runningMaxGroupNo) {
              runningMaxGroupNo = targetGroupNo;
            }
          }

          const payload: Omit<ProductGroup, 'id'> = {
            groupno: targetGroupNo,
            groupname: row.groupname
          };

          return this.createGroupWithRetry(payload);
        });

        (requests.length > 0 ? forkJoin(requests) : of([])).subscribe({
          next: () => {
            this.loadGroups();
            this.prepareNewGroupNo();
            alert(`Imported ${rows.length} product groups successfully.`);
            input.value = '';
          },
          error: (err: unknown) => {
            const message = err instanceof Error ? err.message : 'Import failed.';
            alert(message);
            input.value = '';
          }
        });
      });
    };
    reader.readAsArrayBuffer(file);
  }
}
