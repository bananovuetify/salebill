import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';

export type AppSection = 'newsalebill' | 'ewoodbill' | 'products' | 'productgroups' | 'dayendjob' | 'purchase';

@Component({
  selector: 'app-top-menu',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './top-menu.component.html'
})
export class TopMenuComponent {
  @Input() activeSection: AppSection = 'newsalebill';
  @Input() currentUsername = '';
  @Input() currentRole: 'user' | 'superuser' | null = null;
  @Output() sectionChange = new EventEmitter<AppSection>();
  @Output() logout = new EventEmitter<void>();
  isBillingMenuOpen = false;

  toggleBillingMenu(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.isBillingMenuOpen = !this.isBillingMenuOpen;
  }

  showNewSaleBill(event: Event): void {
    event.preventDefault();
    this.isBillingMenuOpen = false;
    this.sectionChange.emit('newsalebill');
  }

  showProducts(event: Event): void {
    event.preventDefault();
    this.isBillingMenuOpen = false;
    this.sectionChange.emit('products');
  }

  showEwoodBill(event: Event): void {
    event.preventDefault();
    this.isBillingMenuOpen = false;
    this.sectionChange.emit('ewoodbill');
  }

  showProductGroups(event: Event): void {
    event.preventDefault();
    this.isBillingMenuOpen = false;
    this.sectionChange.emit('productgroups');
  }

  showPurchase(event: Event): void {
    event.preventDefault();
    this.isBillingMenuOpen = false;
    this.sectionChange.emit('purchase');
  }

  showDayEndJob(event: Event): void {
    event.preventDefault();
    this.isBillingMenuOpen = false;
    this.sectionChange.emit('dayendjob');
  }

  onLogout(event: Event): void {
    event.preventDefault();
    this.logout.emit();
  }

  @HostListener('document:click')
  closeMenu(): void {
    this.isBillingMenuOpen = false;
  }
}
