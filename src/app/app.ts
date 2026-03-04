import { Component, inject, signal } from '@angular/core';
import { DayEndJobComponent } from './features/dayendjob/dayendjob.component';
import { EwoodBillComponent } from './features/ewoodbill/ewoodbill.component';
import { NewSaleBillComponent } from './features/newsalebill/newsalebill.component';
import { ProductGroupComponent } from './features/productgroup/productgroup.component';
import { ProductComponent } from './features/products/product.component';
import { PurchaseComponent } from './features/purchase/purchase.component';
import { AppSection, TopMenuComponent } from './layouts/top-menu.component';
import { LoginComponent } from "./features/login/login.component";
import { AuthService } from './core/auth.service';
  

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TopMenuComponent, NewSaleBillComponent, EwoodBillComponent, PurchaseComponent, ProductComponent, ProductGroupComponent, DayEndJobComponent, LoginComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private readonly authService = inject(AuthService);
  protected readonly title = signal('salebill');
  protected readonly isLoggedIn = this.authService.isLoggedIn;
  protected readonly currentUsername = this.authService.currentUsername;
  protected readonly currentRole = this.authService.currentRole;
  
  activeSection: AppSection = 'newsalebill';

  onSectionChange(section: AppSection): void {
    this.activeSection = section;
  }

  onLogout(): void {
    this.authService.logout();
  }

  onLoggedIn(): void {
    // Login was successful, the isLoggedIn signal will update automatically
    // Reset section to default
    this.activeSection = 'newsalebill';
  }
}
