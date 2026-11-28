import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { UserService } from '../../services/user.service';
import { AuthService } from '../../services/auth.service';
import { Router } from '@angular/router';

@Component({
    selector: 'app-profile',
    imports: [],
    templateUrl: './profile.component.html',
    styleUrls: ['./profile.component.sass']
})
export class ProfileComponent implements OnInit {
  userForm: FormGroup;
  userData: any;
  errorMessage: string | null = null;
  successMessage: string | null = null;

  constructor(
    private fb: FormBuilder,
    private userService: UserService,
    private authService: AuthService,
    private router: Router
  ) {
    this.userForm = this.fb.group({
      full_name: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      phone_number: [''],
      birth_date: [''],
    });
  }

  ngOnInit(): void {
    this.loadUserData();
  }

  loadUserData() {
    const token = this.authService.getAccessToken();
    if (token) {
      this.userService.getUserProfile().subscribe(
        (data) => {
          this.userData = data;
          this.userForm.patchValue(this.userData); // Popola il form con i dati dell'utente
        },
        (error) => {
          this.errorMessage = 'Errore nel caricamento dei dati.';
        }
      );
    } else {
      this.router.navigate(['/login']);
    }
  }

  onSubmit() {
    if (this.userForm.valid) {
      this.userService.updateUserProfile(this.userForm.value).subscribe(
        (response) => {
          this.successMessage = 'Dati aggiornati con successo!';
          this.loadUserData();
        },
        (error) => {
          this.errorMessage = 'Errore nell\'aggiornamento dei dati.';
        }
      );
    }
  }
}
