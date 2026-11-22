<?php

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LocaleSwitchTest extends TestCase
{
    public function test_locale_switch_is_shared_with_the_next_inertia_page(): void
    {
        $this->from('/')
            ->post(route('locale.switch', ['locale' => 'en']))
            ->assertRedirect('/');

        $this->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('locale', 'en')
                ->where('translations.Réquisition', 'Requisition'));
    }
}
