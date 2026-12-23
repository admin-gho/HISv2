import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { GHODataTable } from '../../core/controls/table/table';
import { GHOService } from '../../services/ghosrvs';
import { environment } from '../../../environments/environment';
import { TenantDetails } from './tenant-details/tenant-details';
import { GhoIcon } from '../../core/controls/ui/icon';

/**
 * PRXHIS: tenant search list → tenant profile.
 * Other projects: the signed-in tenant's own profile (logo, cover, banners, details).
 * Branding / upload logic lives in TenantDetails (no longer duplicated here).
 */
@Component({
  standalone: true,
  selector: 'app-tenants',
  imports: [GHODataTable, TenantDetails, GhoIcon],
  templateUrl: './tenants.html',
  styleUrls: ['./shared/gho-ui.css', './tenants.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Tenants implements OnInit {
  private srv = inject(GHOService);
  readonly projectName = environment.project;
  readonly isAdmin = this.projectName === 'PRXHIS';

  readonly view = signal<'list' | 'tenant'>('list');
  readonly selectedTenantId = signal('');

  ngOnInit(): void {
    if (!this.isAdmin) {
      const id = this.srv.getsession('tenantId') || '';
      this.selectedTenantId.set(id);
      if (!id) this.srv.openDialog('Tenant', 'e', 'Tenant ID not found in session.');
    }
  }

  onTenantRowClick(k: any): void {
    const tenantId = typeof k === 'object' ? k?.ID ?? k?.TenantID ?? k?.tenantId : k;
    const id = String(tenantId ?? '');
    if (!id || id === '0') { console.error('Tenant ID not found:', k); return; }
    this.selectedTenantId.set(id);
    this.view.set('tenant');
  }

  openTenantEdit(k: string): void {
    console.log('Add Tenant:', k);
  }
}
