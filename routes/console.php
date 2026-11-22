<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('requisitions:archive-expired')->dailyAt('00:05');
Schedule::command('requisitions:send-daily-digest')->dailyAt('07:00');
Schedule::command('requisitions:check-delays')->dailyAt('08:00');
Schedule::command('payment-requests:check-delays')->hourly();