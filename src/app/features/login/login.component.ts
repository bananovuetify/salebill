import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService, LoginRole } from '../../core/auth.service';

type LoginFormGroup = FormGroup<{
  role: FormControl<LoginRole>;
  username: FormControl<string>;
  password: FormControl<string>;
}>;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  private readonly authService = inject(AuthService);

  @Output() loggedIn = new EventEmitter<void>();

  errorMessage = '';
  isLoading = signal(false);
  showPassword = signal(false);

  loginForm: LoginFormGroup = new FormGroup({
    role: new FormControl<LoginRole>('user', { nonNullable: true }),
    username: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] })
  });

  togglePasswordVisibility(): void {
    this.showPassword.update(value => !value);
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    
    // Simulate login delay for UX
    setTimeout(() => {
      const formValue = this.loginForm.getRawValue();
      const success = this.authService.login(formValue.username, formValue.role, formValue.password);
      if (!success) {
        this.errorMessage = 'Username and password are required.';
        this.isLoading.set(false);
        return;
      }

      this.errorMessage = '';
      this.loggedIn.emit();
      this.isLoading.set(false);
    }, 600);
  }
}
