
import {
  ChangeDetectorRef,
  Component,
  inject,
  OnChanges,
  SimpleChanges,
  input
} from '@angular/core';

import { catchError } from 'rxjs';

import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { AssignProvider, Provider } from './assign-provider/assign-provider';
import { AddRemarks } from './add-remarks/add-remarks';

import {
  Tracker,
  TrackingEvent
} from './tracker/tracker';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  selector: 'booking-details',
  standalone: true,
  imports: [GhoIcon, Tracker, AssignProvider, AddRemarks],
  templateUrl: './order-details.html',
  styleUrl: './order-details.scss'
})
export class OrderDetails implements OnChanges {

  readonly id = input<string | null>(null);

  typeid: string = '0';

  srv = inject(GHOService);
  utl = inject(GHOUtitity);

  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  ds: any = null;
  tabhandler: number = 0;

  orderDetails: any = null;
  providerList: any = null;

  private cdr = inject(ChangeDetectorRef);

  providers: Provider[] = [];
  selectedProviderId: string | number | null = null;

  trackingEvents: TrackingEvent[] = [];

  // Controls whether the assign component is displayed after clicking Reassign.
  showAssignProvider = false;

  bookingTypeMap: Record<number, string> = {
    1: 'General Medicine',
    2: 'Medicine Delivery',
    3: 'Nursing Service',
    4: 'Sample Collection'
  };

  getBookingType(type: number | null | undefined): string {
    return this.bookingTypeMap[type ?? 0] ?? 'Unknown Service';
  }

  onProviderSelected(provider: Provider): void {
    this.selectedProviderId = provider.id;
    this.cdr.detectChanges();
  }

  // Called when Reassign Provider is clicked in the tracker.
  onReassign(): void {
    this.showAssignProvider = true;
    this.selectedProviderId = null;
    this.cdr.detectChanges();
  }

  onBookingAction(action: 'assign' | 'decline'): void {
    const id = this.id();
    if (!id) {
      return;
    }

    if (action === 'assign' && !this.selectedProviderId) {
      this.srv.openDialog(
        'AppDbObject',
        'w',
        'Please select a provider.'
      );
      return;
    }

    const c1 = action === 'assign' ? '1' : '0';

    this.tv = [
      {
        T: 'dk1',
        V: id.toString()
      },
      {
        T: 'dk2',
        V: action === 'assign'
          ? this.selectedProviderId?.toString() ?? ''
          : ''
      },
      {
        T: 'c1',
        V: c1
      },
      {
        T: 'c8',
        V: '3'
      },
      {
        T: 'c10',
        V: '2'
      }
    ];

    this.srv.getdata('hcare_', this.tv).subscribe({
      next: (r) => {
        if (r?.Status == 1 && r?.Data) {
          const message =
            r.Data?.[0]?.[0]?.msg ||
            (
              action === 'assign'
                ? 'Booking accepted successfully.'
                : 'Booking declined successfully.'
            );

          this.srv.openDialog('AppDbObject', 's', message);

          this.selectedProviderId = null;

          // Close the assign component after a successful assignment.
          if (action === 'assign') {
            this.showAssignProvider = false;
          }

          this.get();
          this.getTrackerData();
        } else {
          this.srv.openDialog(
            'AppDbObject',
            'w',
            r?.Info || 'Unable to process booking.'
          );
        }
      },
      error: (err) => {
        console.error('Booking Action Error:', err);

        this.srv.openDialog(
          'Home Care Booking',
          'e',
          err?.message || 'Something went wrong.'
        );
      }
    });
  }

  getBookingStatus(status: number | null | undefined): string {
    switch (status) {
      case 0: return 'Pending';
      case 1: return 'Confirmed';
      case 2: return 'Assigned';
      case 3: return 'In Progress';
      case 4: return 'Completed';
      case 5: return 'Confirmed';
      case 6: return 'Cancelled';
      default: return 'Unknown';
    }
  }

  getPaymentStatus(status: number | null | undefined): string {
    switch (status) {
      case 0: return 'Pending';
      case 1: return 'Paid';
      case 2: return 'Failed';
      case 3: return 'Refunded';
      default: return 'Unknown';
    }
  }

  getPaymentBadgeClass(status: number | null | undefined): string {
    switch (status) {
      case 1: return 'badge-paid';
      case 2: return 'badge-danger';
      case 3: return 'badge-refunded';
      default: return 'badge-pending';
    }
  }

  getBookingStatusClass(status: number | null | undefined): string {
    switch (status) {
      case 1:
      case 5:
        return 'badge-checked-in';
      case 6:
        return 'badge-danger';
      default:
        return 'badge-pending';
    }
  }

  getPatientInitials(name: string | null | undefined): string {
    if (!name) {
      return 'NA';
    }

    const parts = name
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    if (parts.length === 1) {
      return parts[0].substring(0, 2).toUpperCase();
    }

    return (
      parts[0].charAt(0) +
      parts[parts.length - 1].charAt(0)
    ).toUpperCase();
  }

  onRemarkSave(remark: string): void {
    this.tv = [
      { T: 'dk1', V: this.id() },
      { T: 'dk2', V: remark },
      { T: 'c8', V: '16' },
      { T: 'c10', V: '2' }
    ];

    this.srv.getdata('hcare_', this.tv).subscribe({
      next: (r) => {
        if (r?.Status == 1 && r?.Data) {
          this.srv.openDialog('AppDbObject', 's', this.res.Info);
        } else {
          this.srv.openDialog('AppDbObject', 'w', r.Info);
        }
      },
      error: (err) => {
        console.error('Error:', err);
      }
    });
  }

  onRemarkCancel(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['id'] && this.id()) {
      this.showAssignProvider = false;
      this.get();
      this.getTrackerData();
    }
  }

  viewOnMap(address: string | null | undefined): void {
    if (!address?.trim()) {
      this.srv.openDialog(
        'Home Care Booking',
        'w',
        'Service address is not available.'
      );
      return;
    }

    const fullAddress = `${address.trim()}, Kerala, India`;
    const encodedAddress = encodeURIComponent(fullAddress);

    const mapUrl =
      `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;

    window.open(mapUrl, '_blank', 'noopener,noreferrer');
  }

  getTrackerData(): void {
    const id = this.id();
    if (!id) {
      return;
    }

    const trackerTags: tags[] = [
      { T: 'dk1', V: id.toString() },
      { T: 'c8', V: '20' },
      { T: 'c10', V: '2' }
    ];

    this.srv
      .getdata('hcare_', trackerTags)
      .pipe(
        catchError((err) => {
          this.srv.openDialog(
            'Home Care Booking',
            'e',
            err?.message ?? 'Failed to load tracker data.'
          );
          throw err;
        })
      )
      .subscribe((r) => {
        this.res = r;

        if (r.Status == 1) {
          this.trackingEvents = (r.Data?.[0] ?? []).map(
            (item: any, index: number) => ({
              index: index + 1,
              title: item.Action,
              timestamp: item.CreatedAt,
              performedBy: item.PerformedBy,
              completed: true
            })
          );

          this.cdr.detectChanges();
        } else {
          this.srv.openDialog(
            'Home Care Booking',
            'w',
            this.res.Info
          );
        }
      });
  }

  getOrderDetails(): void {
    this.tv = [
      { T: 'dk1', V: this.id() },
      { T: 'c8', V: '2' },
      { T: 'c10', V: '2' }
    ];

    this.srv.getdata('hcare_', this.tv).subscribe({
      next: (r) => {
        if (r?.Status == 1 && r?.Data) {
          this.orderDetails = r.Data[0]?.[0] ?? null;

          this.providerList = (r.Data[1] ?? []).map(
            (provider: any) => ({
              id: provider.ID,
              name: provider.UserName?.trim(),
              image: null
            })
          );

          this.providers = this.providerList;
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        console.error('Order Details Error:', err);
      }
    });
  }

  private get(): void {
    const id = this.id();
    if (!id) {
      return;
    }

    this.tv = [
      { T: 'dk1', V: id.toString() },
      { T: 'c10', V: '18' }
    ];

    this.srv
      .getdata('dwops', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog(
            'Home Care Booking',
            'e',
            err?.message ?? 'Failed to load booking details.'
          );
          throw err;
        })
      )
      .subscribe((r) => {
        this.res = r;

        if (r.Status == 1) {
          this.ds = r.Data[0][0];

          this.tabhandler = Math.floor(
            Math.random() * 1000000
          );

          this.getOrderDetails();
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog(
            'Home Care Booking',
            'w',
            this.res.Info
          );
        }
      });
  }
}
