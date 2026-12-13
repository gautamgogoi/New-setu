<?php

namespace App\Services;

use App\Models\MarketplaceTag;
use App\Models\MarketplaceTagAssignment;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServiceCategory;
use Illuminate\Support\Collection;

/**
 * Promotional tag engine.
 *
 * Tags are never hardcoded in the frontend. This service resolves which tags
 * apply to a category, service or product, honouring:
 *
 *  - the admin visibility switches (cards / details / dashboard / search /
 *    mobile / featured),
 *  - the start and expiry dates,
 *  - the automatic "NEW" rule that fires for N days after publishing,
 *  - the automatic "HIGH COMMISSION" rule that fires only once the resolved
 *    commission rate reaches the configured threshold,
 *  - the admin manual override, which always wins.
 */
class TagService
{
    /**
     * Visibility switches per rendering context.
     *
     * @var array<string, string>
     */
    public const CONTEXT_SWITCH = [
        'cards' => 'show_on_cards',
        'details' => 'show_on_details',
        'dashboard' => 'show_on_dashboard',
        'search' => 'show_in_search',
        'mobile' => 'show_on_mobile',
        'featured' => 'show_in_featured',
    ];

    /**
     * Resolve the effective tags for a taggable subject.
     *
     * @param  string  $taggableType  category|service|product
     * @param  int  $taggableId
     * @param  string  $context  one of self::CONTEXT_SWITCH
     * @param  array{commission_rate?: string|null, published_at?: mixed}  $subject
     * @return Collection<int, array<string, mixed>>
     */
    public function effectiveTags(
        string $taggableType,
        int $taggableId,
        string $context = 'cards',
        array $subject = []
    ): Collection {
        if ($taggableId <= 0) {
            return collect();
        }

        $switch = self::CONTEXT_SWITCH[$context] ?? 'show_on_cards';

        $assignments = MarketplaceTagAssignment::with('tag')
            ->where('taggable_type', $taggableType)
            ->where('taggable_id', $taggableId)
            ->get();

        $tags = [];

        foreach ($assignments as $assignment) {
            $tag = $assignment->tag;

            if (! $tag) {
                continue;
            }

            if (! $tag->$switch) {
                continue;
            }

            if (! $this->applies($tag, $assignment, $subject)) {
                continue;
            }

            $tags[] = $tag;
        }

        // Automatic rules can add a tag that was never assigned by hand.
        foreach ($this->automaticTags($taggableType, $taggableId, $subject) as $tag) {
            if (! $tag->$switch) {
                continue;
            }

            $tags[] = $tag;
        }

        // Deduplicate — a manual assignment and an automatic rule may both
        // nominate the same tag.
        $unique = [];

        foreach ($tags as $tag) {
            $unique[$tag->id] = $tag;
        }

        return collect($unique)
            ->sortBy([
                fn ($tag) => $tag->display_priority,
                fn ($tag) => $tag->name,
            ])
            ->values()
            ->map(fn (MarketplaceTag $tag) => $this->presentTag($tag));
    }

    /**
     * Assign a tag to a category, service or product.
     */
    public function assign(
        MarketplaceTag $tag,
        string $taggableType,
        int $taggableId,
        ?int $userId = null,
        bool $isManual = true
    ): MarketplaceTagAssignment {
        return MarketplaceTagAssignment::updateOrCreate(
            [
                'marketplace_tag_id' => $tag->id,
                'taggable_type' => $taggableType,
                'taggable_id' => $taggableId,
            ],
            [
                'is_manual' => $isManual,
                'assigned_by' => $userId,
            ]
        );
    }

    public function unassign(int $assignmentId): bool
    {
        return MarketplaceTagAssignment::where('id', $assignmentId)->delete() > 0;
    }

    /**
     * Remove every tag assignment for a subject.
     */
    public function detachAll(string $taggableType, int $taggableId): int
    {
        return MarketplaceTagAssignment::where('taggable_type', $taggableType)
            ->where('taggable_id', $taggableId)
            ->delete();
    }

    /**
     * A tag applies when the admin manual override says so, or when the tag
     * is active and inside its own date window.
     *
     * @param  array<string, mixed>  $subject
     */
    protected function applies(MarketplaceTag $tag, MarketplaceTagAssignment $assignment, array $subject): bool
    {
        if ($tag->manual_override) {
            return $tag->manual_enabled;
        }

        if (! $tag->isEffectiveOn()) {
            return false;
        }

        // A tag carrying a commission threshold only qualifies the subject
        // when the resolved commission rate reaches that threshold. Without a
        // threshold the tag has to have been assigned by the admin.
        if ($tag->commission_threshold_percent !== null) {
            $rate = $subject['commission_rate'] ?? null;

            if ($rate === null) {
                return false;
            }

            return bccomp((string) $rate, (string) $tag->commission_threshold_percent, 3) >= 0;
        }

        return true;
    }

    /**
     * Tags that qualify a subject without a manual assignment.
     *
     * @param  array<string, mixed>  $subject
     * @return Collection<int, MarketplaceTag>
     */
    protected function automaticTags(string $taggableType, int $taggableId, array $subject): Collection
    {
        $tags = MarketplaceTag::where('is_active', true)->get()
            ->filter(function (MarketplaceTag $tag) use ($subject) {
                if ($tag->manual_override) {
                    return false;
                }

                if ($tag->auto_new_days === null && $tag->commission_threshold_percent === null) {
                    return false;
                }

                if ($tag->auto_new_days !== null) {
                    $publishedAt = $subject['published_at'] ?? null;

                    if (! $publishedAt) {
                        return false;
                    }

                    $published = $publishedAt instanceof \DateTimeInterface
                        ? \Illuminate\Support\Carbon::instance($publishedAt)
                        : \Illuminate\Support\Carbon::parse($publishedAt);

                    // A signed difference, so a service published in the future
                    // is still inside the NEW window.
                    $days = (int) $published->diffInDays(now(), false);

                    if ($days > (int) $tag->auto_new_days) {
                        return false;
                    }
                }

                if ($tag->commission_threshold_percent !== null) {
                    $rate = $subject['commission_rate'] ?? null;

                    if ($rate === null) {
                        return false;
                    }

                    if (bccomp((string) $rate, (string) $tag->commission_threshold_percent, 3) < 0) {
                        return false;
                    }
                }

                return true;
            });

        return $tags->values();
    }

    /**
     * @return array<string, mixed>
     */
    public function presentTag(MarketplaceTag $tag): array
    {
        return [
            'id' => $tag->id,
            'name' => $tag->name,
            'code' => $tag->code,
            'description' => $tag->description,
            'icon' => $tag->icon,
            'style' => $tag->display_style,
            'priority' => $tag->display_priority,
            'colours' => [
                'tag' => $tag->tag_colour,
                'background' => $tag->background_colour,
                'text' => $tag->text_colour,
                'border' => $tag->border_colour,
            ],
        ];
    }

    /**
     * Resolve the tags for a service, including the tags inherited from its
     * category.
     *
     * @param  array<string, mixed>  $subject
     * @return Collection<int, array<string, mixed>>
     */
    public function tagsForService(Service $service, string $context = 'cards', array $subject = []): Collection
    {
        $tags = $this->effectiveTags('service', $service->id, $context, $subject);

        if ($service->service_category_id) {
            $categoryTags = $this->effectiveTags(
                'category',
                (int) $service->service_category_id,
                $context,
                $subject
            );

            $existing = $tags->pluck('id')->all();

            foreach ($categoryTags as $tag) {
                if (! in_array($tag['id'], $existing, true)) {
                    $tags->push($tag);
                }
            }

            $tags = $tags->sortBy([
                fn ($tag) => $tag['priority'],
                fn ($tag) => $tag['name'],
            ])->values();
        }

        return $tags;
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    public function tagsForProduct(Product $product, string $context = 'cards', array $subject = []): Collection
    {
        return $this->effectiveTags('product', $product->id, $context, $subject);
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    public function tagsForCategory(ServiceCategory $category, string $context = 'cards'): Collection
    {
        return $this->effectiveTags('category', $category->id, $context);
    }
}
