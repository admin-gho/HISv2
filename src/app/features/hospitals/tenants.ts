import { ChangeDetectorRef, Component, inject, viewChild } from '@angular/core';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';

@Component({
  standalone: true,
  selector: 'app-tenants',
  imports: [GHODataWindow],
  templateUrl: `./tenants.html`,
})
export class Tenants {

  tenantId: string = '2';
  editoj = viewChild<GHODataWindow>('editoj');
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    
  }

  onSaveSuccess(event: any): void {
  }

 
}