import { Component, EventEmitter, OnChanges, Output, SimpleChanges, input, linkedSignal, model } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHODataTable } from '../../../../core/controls/table/table';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../../core/controls/ui/tabs';

export interface EditRequest {
  tag: string;
  title: string;
  key: any;
}

@Component({
  standalone: true,
  selector: 'bookingdetails-tabs',
  imports: [CommonModule, GhoTabs, GhoTab, GhoTabLabel, GHODataTable],
  templateUrl: './order-details-tabs.html',
})
export class OrderDetailsTabs implements OnChanges {
  readonly id = model<string>("0");
  readonly ds = input<[]>([]);
  readonly handle = input<number>(0);
  readonly sideTabIndexInput = input<number>(0, { alias: 'sideTabIndex' });
  /** Starts from the input; this component can change it. */
  readonly sideTabIndex = linkedSignal(() => this.sideTabIndexInput());
  @Output() sideTabIndexChange = new EventEmitter<number>();
  @Output() edit = new EventEmitter<EditRequest>();
  type: string = '0';
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['handle']) {
      if (changes['handle'].currentValue) {
        this.id.set(this.ds()['BookingID'] || '0');
        this.type = this.ds()['BookingType'] || '0';
      }
    }
  }


  onAddNew(tag: string, title: string) {
    this.edit.emit({ tag, title, key: 'xx' });
  }

  onRowClicked(tag: string, title: string, key: any) {
    this.edit.emit({ tag, title, key });
  }

  onIndexChange(index: number) {
    this.sideTabIndex.set(index);
    this.sideTabIndexChange.emit(index);
  }
}