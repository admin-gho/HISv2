import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  OnInit,
  SimpleChanges,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import type { GhoPageEvent } from '../../../core/controls/ui/pager';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  selector: 'gho-expandable-test-card',
  standalone: true,
  imports: [CommonModule, GhoIcon],
  templateUrl: './expandable-lab-card.html',
  styleUrl: './expandable-lab-card.css',
})
export class GHOExpandableTestCardComponent implements OnInit, OnChanges {
  @Input() ds: any[] = [];

  @Input() groupKey = 'ID';
  @Input() dateKey = 'Date';
  @Input() doctorKey = 'Doctor';
  @Input() testNameKey = 'TestName';

  @Output()
  rowclicked = new EventEmitter<any>();

  groupedData: any[] = [];

  pagedItems: any[] = [];

  pageSize = 10;
  pageIndex = 0;

  ngOnInit() {
    this.prepareData();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['ds']) {
      this.prepareData();
    }
  }

  prepareData() {
    this.groupedData = this.groupTests(this.ds);

    this.updatePagedItems();
  }

  groupTests(data: any[]) {
    const grouped: any = {};

    data.forEach((item, index) => {
      const id = item.ID;

      if (!grouped[id]) {
        grouped[id] = {
          ID: id,
          Date: item.Date,
          Doctor: item.Doctor,
          Tests: [],
        };
      }

      grouped[id].Tests.push({
        // create unique test id
        ID: `${id}-${index}`,

        LabOrderID: id,

        Name: item.TestName,

        Category: item.Category ?? 'Lab',
      });
    });

    return Object.values(grouped).reverse();
  }

  updatePagedItems() {
    const start = this.pageIndex * this.pageSize;

    const end = start + this.pageSize;

    this.pagedItems = this.groupedData.slice(start, end);
  }

  pageChanged(event: GhoPageEvent) {
    this.pageIndex = event.pageIndex;

    this.pageSize = event.pageSize;

    this.updatePagedItems();
  }

  open(test: any) {
    this.rowclicked.emit(test);
  }
}


