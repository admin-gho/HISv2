
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject, ChangeDetectorRef } from '@angular/core';

import { CommonModule } from '@angular/common';
import type { GhoPageEvent } from '../../../core/controls/ui/pager';

import { GHOUtitity } from '../../../services/utilities';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoPager } from '../../../core/controls/ui/pager';
@Component({
  selector: 'gho-patient-lab-order',
  standalone: true,
  imports: [CommonModule, GhoIcon, GhoPager],
  templateUrl: './lab-order.html',
  styleUrl: './lab-order.css'
})
export class GHOPatientLabOrderComponent implements OnInit, OnChanges {

  utl = inject(GHOUtitity);
  cdr = inject(ChangeDetectorRef);
  @Input() title = '';
  @Input() tag = '';
  @Input() c10 = '2';
  @Input() detailkey = '';
  @Input() isdetail = false;
  @Input() data: any[] = [];
  @Output() rowclicked = new EventEmitter<any>();
  ds: any[] = [];
  pagedItems: any[] = [];
  pageSize = 10;
  pageIndex = 0;
  loading = false;

  async ngOnInit() {
    if (this.data && this.data.length > 0) {
      this.ds = this.groupOrders(this.data);
      this.updatePagedItems();
      this.cdr.detectChanges();
      return;
    }
    await this.loadData();
  }



  async ngOnChanges(changes: SimpleChanges) {
    if (changes['data']) {
      if (this.data && this.data.length > 0) {
        this.ds = this.groupOrders(this.data);
        this.updatePagedItems();
        this.cdr.detectChanges();
        return;
      }

    }
    if (
      changes['detailkey'] &&
      changes['detailkey'].currentValue !==
      changes['detailkey'].previousValue
    ) {

      await this.loadData();

    }

  }
  async loadData() {
    if (
      this.isdetail &&
      (!this.detailkey || this.detailkey === '0')
    ) {
      this.ds = [];
      this.pagedItems = [];
      return;
    }
    try {
      const obs = await this.utl.list(
        this.detailkey,
        this.tag,
        this.c10
      );
      obs.subscribe({
        next: (res: any) => {
          const data = res?.[0] ?? [];
          this.ds = this.groupOrders(data);
          this.updatePagedItems();
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.ds = [];
          this.pagedItems = [];
        }
      });

    }
    catch (err) {

    }

  }



  groupOrders(data: any[]) {
    const grouped: any = {};
    data.forEach(item => {
      const id = item.ID;
      if (!grouped[id]) {
        grouped[id] = {
          ID: id,
          Date: item.Date ?? item['Created At'],
          Doctor: item.Doctor,
          Tests: [],
          expanded: false

        };

      }

      grouped[id].Tests.push({
        ID: item.ID,
        Name: item.TestName ?? item['Test Name']

      });

    });
    return Object.values(grouped).reverse();

  }



  updatePagedItems() {
    const start =
      this.pageIndex * this.pageSize;

    const end =
      start + this.pageSize;


    this.pagedItems =
      this.ds.slice(start, end);

  }



  pageChanged(event: GhoPageEvent) {

    this.pageIndex =
      event.pageIndex;

    this.pageSize =
      event.pageSize;


    this.updatePagedItems();

  }



  toggleExpand(order: any) {

    order.expanded =
      !order.expanded;

  }



  open(test: any) {

    this.rowclicked.emit(test.ID);

  }



  viewAll(order: any) {
    this.rowclicked.emit(order.ID);

  }

}