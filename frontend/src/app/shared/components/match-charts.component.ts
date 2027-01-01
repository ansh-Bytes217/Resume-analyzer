import { Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild } from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-match-charts',
  standalone: true,
  template: `
    <div class="charts-grid">
      <div class="chart-box">
        <h3>Match Score Distribution</h3>
        <div class="canvas-wrap">
          <canvas #distCanvas aria-label="Match score distribution chart"></canvas>
        </div>
      </div>
      <div class="chart-box">
        <h3>Top Demanded vs Missing Skills</h3>
        <div class="canvas-wrap">
          <canvas #skillsCanvas aria-label="Skill demand versus missing skills chart"></canvas>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .charts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
        gap: 1.25rem;
      }
      .chart-box h3 {
        margin: 0 0 0.75rem;
        font-size: 1rem;
      }
      .canvas-wrap {
        position: relative;
        height: 250px;
      }
    `,
  ],
})
export class MatchChartsComponent implements OnChanges, OnDestroy {
  @ViewChild('distCanvas', { static: true }) distCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('skillsCanvas', { static: true }) skillsCanvas!: ElementRef<HTMLCanvasElement>;

  @Input() scoreDistribution: { label: string; count: number }[] = [];
  @Input() topDemandedSkills: { skill: string; count: number }[] = [];
  @Input() topMissingSkills: { skill: string; count: number }[] = [];

  private distChart?: Chart;
  private skillsChart?: Chart;

  ngOnChanges(): void {
    this.renderDistribution();
    this.renderSkills();
  }

  ngOnDestroy(): void {
    this.distChart?.destroy();
    this.skillsChart?.destroy();
  }

  private renderDistribution(): void {
    this.distChart?.destroy();
    const ctx = this.distCanvas?.nativeElement.getContext('2d');
    if (!ctx) return;

    const config: ChartConfiguration<'doughnut'> = {
      type: 'doughnut',
      data: {
        labels: this.scoreDistribution.map((d) => d.label),
        datasets: [
          {
            data: this.scoreDistribution.map((d) => d.count),
            backgroundColor: ['#ef4444', '#f59e0b', '#3b82f6', '#10b981'],
            borderWidth: 2,
            borderColor: '#ffffff',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
        },
      },
    };
    this.distChart = new Chart(ctx, config);
  }

  private renderSkills(): void {
    this.skillsChart?.destroy();
    const ctx = this.skillsCanvas?.nativeElement.getContext('2d');
    if (!ctx) return;

    const skillNames = Array.from(
      new Set([
        ...this.topDemandedSkills.map((s) => s.skill),
        ...this.topMissingSkills.map((s) => s.skill),
      ])
    ).slice(0, 7);

    const demandMap = new Map(this.topDemandedSkills.map((s) => [s.skill, s.count]));
    const missingMap = new Map(this.topMissingSkills.map((s) => [s.skill, s.count]));

    const config: ChartConfiguration<'bar'> = {
      type: 'bar',
      data: {
        labels: skillNames,
        datasets: [
          {
            label: 'Job Demand',
            data: skillNames.map((n) => demandMap.get(n) || 0),
            backgroundColor: '#2563eb',
            borderRadius: 6,
          },
          {
            label: 'Candidate Skill Gaps',
            data: skillNames.map((n) => missingMap.get(n) || 0),
            backgroundColor: '#f59e0b',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0 } },
        },
        plugins: {
          legend: { position: 'bottom' },
        },
      },
    };
    this.skillsChart = new Chart(ctx, config);
  }
}
