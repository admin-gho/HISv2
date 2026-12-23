
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    input,
    model,
    output,
    signal,
    untracked
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { GhoIcon } from '../../../core/controls/ui/icon';

export interface CalDay {
    date: Date;
    day: number;
    inMonth: boolean;
    today: boolean;
    weekend: boolean;
    count: number;
}

@Component({
    selector: 'lab-calendar',
    standalone: true,
    imports: [DatePipe, GhoIcon],
    templateUrl: './lab-calendar.html',
    styleUrl: './lab-calendar.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabCalendar {

    readonly selected = model<Date>(startOfDay(new Date()));

    /** Count of lab orders for the selected date only. */
    readonly selectedCount = input<number | null>(null);

    readonly dateSelected = output<Date>();
    readonly monthChanged = output<Date>();

    readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    readonly month = signal(firstDayOfMonth(new Date()));

    readonly loading = signal(false);

    readonly calendar = computed<CalDay[]>(() => {
        const firstOfMonth = this.month();
        const selected = this.selected();
        const today = startOfDay(new Date());

        const daysBackToMonday = (firstOfMonth.getDay() + 6) % 7;
        const gridStart = new Date(firstOfMonth);
        gridStart.setDate(1 - daysBackToMonday);

        const cells: CalDay[] = [];

        for (let i = 0; i < 42; i++) {
            const date = new Date(gridStart);
            date.setDate(gridStart.getDate() + i);

            const inMonth = date.getMonth() === firstOfMonth.getMonth();

            cells.push({
                date,
                day: date.getDate(),
                inMonth,
                today: sameDay(date, today),
                weekend: date.getDay() === 0 || date.getDay() === 6,
                count: sameDay(date, selected)
                    ? (this.selectedCount() ?? 0)
                    : 0,
            });
        }

        return cells;
    });

    readonly monthTotal = computed(() => this.selectedCount() ?? 0);

    constructor() {
        effect(() => {
            const day = this.selected();
            untracked(() => this.setMonth(day));
        });
    }

    selectDay(cell: CalDay) {
        const day = startOfDay(cell.date);

        this.selected.set(day);

        if (!cell.inMonth) {
            this.setMonth(day);
        }

        this.dateSelected.emit(day);
    }

    shiftMonth(step: number) {
        const current = this.month();

        this.setMonth(
            new Date(
                current.getFullYear(),
                current.getMonth() + step,
                1
            )
        );
    }

    goToday() {
        const today = startOfDay(new Date());

        this.selected.set(today);
        this.setMonth(today);
        this.dateSelected.emit(today);
    }

    private setMonth(anyDateInMonth: Date) {
        const newMonth = firstDayOfMonth(anyDateInMonth);

        if (newMonth.getTime() === this.month().getTime()) {
            return;
        }

        this.month.set(newMonth);
        this.monthChanged.emit(newMonth);
    }

    isSelected(cell: CalDay): boolean {
        return sameDay(cell.date, this.selected());
    }
}

// Helpers

function startOfDay(date: Date): Date {
    const c = new Date(date);
    c.setHours(0, 0, 0, 0);
    return c;
}

function firstDayOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

function sameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear()
        && a.getMonth() === b.getMonth()
        && a.getDate() === b.getDate();
}
