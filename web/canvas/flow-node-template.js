/* IcNode template: the single Vue template string shared by every infinite-canvas node.
   Extracted verbatim from flow-node-view.js (P3 finite split, 2026-11-22). The universal
   generator panel is inlined verbatim below; there is no closure state or JS interpolation. */

export const icNodeTemplate = `    <div class="icn" :class="['icn--' + data.role, { 'is-selected': selected, 'is-running': isRunningFrame, 'is-waiting': isWaiting, 'is-error': isError, 'is-muted': !!data.muted, 'is-ignored': !!data.ignored, 'icn--badge-title': badgeTitle, 'icn--studio': studioNode || materialNode }]" :style="rootStyle"
         @dblclick.stop="startEdit" @contextmenu="openNodeMenu">
      <!-- Generation progress runs once around the node frame. pathLength=100
           maps the dash straight to the 0..1 genProgress value, so the ring
           follows any node size without JS measuring the perimeter. -->
      <svg v-if="isProgressing && data.status === 'running'" class="icn__frame-progress" aria-hidden="true">
        <rect class="icn__frame-progress-fill" pathLength="100"
              :style="{ strokeDashoffset: 100 - Math.round((data.genProgress || 0) * 100) }" />
      </svg>
      <div class="icn__head" :class="{ 'is-generating': isProgressing && data.status === 'running' }">
        <span v-if="renaming" :ref="setNameBox" class="icn__name icn__name--edit nodrag"
              contenteditable="true" spellcheck="false"
              @keydown="onNameKey" @paste="onNamePaste" @blur="commitRename"
              @dblclick.stop @pointerdown.stop @mousedown.stop></span>
        <template v-else>
          <span class="icn__name" @dblclick.stop="startRename">{{ displayTitle }}</span>
        </template>
        <span v-if="data.muted || data.ignored" class="icn__status-flag nodrag nopan"
              :class="{ 'is-muted': !!data.muted, 'is-ignored': !!data.ignored }"
              v-tip="data.muted ? $t('core.mutedDisabled') : $t('core.bypassedPassThrough')">
          <IcIcon :name="data.muted ? 'mute' : 'eye-off'" :size="13" />
        </span>
        <span class="icn__tag" data-node-tag>
          <button v-if="!tagInfo" class="icn__tag-add nodrag nopan" type="button"
                  v-tip="$t('core.addTag')" @click.stop="toggleTag">
            <IcIcon name="tag" :size="13" />
          </button>
          <button v-else class="icn__tag-chip nodrag nopan" type="button"
                  :style="{ '--icn-tag-color': tagInfo.color }" v-tip="$t('core.changeTag')"
                  @click.stop="toggleTag"><span class="icn__tag-chip-dot"></span><span class="icn__tag-chip-name">{{ $t(tagInfo.name) }}</span></button>
        </span>
      </div>
      <!-- Tag palette hangs off the node root: the header clips overflow, so
           the menu must be a sibling of .icn__head, not its child. -->
      <TagMenu v-if="tagOpen" :current="data.tag || ''" @pick="pickTag" />
      <div class="icn__body" :style="{ height: bodyH + 'px' }">
        <!-- Live generation progress (native ComfyUI WebSocket events, routed
             by prompt_id in core.js genProgress). The card frame carries the
             ring (.icn__frame-progress); the body shows the live sample preview
             (b_preview) with one text row floating on a bottom shade — step +
             phase left, percentage right. No sample yet: the body collapses to
             just that row (see bodyH / onGenPreviewLoad). -->
        <!-- Draggable like the rest of the node body: this card fills the whole
             body while generating, so keeping nodrag / pointerdown.stop here
             made the entire node un-draggable during generation. nopan stays
             (must not pan the canvas); dblclick.stop stays (no rename).
             The card has no interactive controls, so dragging is unambiguous.
             isProgressing (not isGen) so text generators get progress too. -->
        <div v-if="isProgressing && data.status === 'running'" class="icn__genprogress nopan"
             @dblclick.stop>
          <video v-if="data.genPreviewUrl && isVideoMime(data.genPreviewMime)" class="icn__gp-preview"
                 :src="data.genPreviewUrl" muted autoplay loop playsinline
                 @loadedmetadata="onGenPreviewLoad" />
          <img v-else-if="data.genPreviewUrl" class="icn__gp-preview" :src="data.genPreviewUrl"
               alt="" draggable="false" @load="onGenPreviewLoad" />
          <div v-if="data.genPreviewUrl" class="icn__gp-shade"></div>
          <div class="icn__gp-row">
            <span class="icn__gp-total">{{ $t('core.all') }}:
              <b>{{ Math.round((data.genTotalProgress || 0) * 100) }}%</b></span>
            <span class="icn__gp-current">
              <span>{{ $t('core.currentNodeLabel') }}:</span>
              <span class="icn__gp-curname">{{ data.genCurrentNodeName || data.genPhaseText || $t('core.generating') }}</span>
              <b v-if="data.genStepText">{{ data.genStepText }}</b>
              <b v-else>{{ Math.round((data.genCurrentNodeProgress || 0) * 100) }}%</b>
              <em v-if="data.genEtaText" class="icn__gp-eta">{{ data.genEtaText }}</em>
            </span>
          </div>
        </div>
        <!-- LoRA stack: a config-only node whose body uses the Studio
             bottom-sheet CSS (surface gradient, dark palette, 32px controls).
             Each row = enable switch / name select (opens the searchable
             picker) / weight stepper (minus · value · plus) / remove; trigger
             words and the Add LoRA button sit below. Height is content-driven
             from flow-lora-stack.js, so the card grows/shrinks with its rows. -->
        <div v-if="isLora" class="icn__lora nopan" @dblclick.stop
             :class="{ 'is-drop': loraDragOver }"
             @dragover.prevent="onLoraDragOver($event)" @dragleave="onLoraDragLeave($event)"
             @drop.stop.prevent="onLoraDrop($event)">
          <div :ref="setLoraMainEl" class="icn__lp-main">
            <div class="icn__lp-head">
              <span class="icn__lp-title">{{ $t('core.enabledLorasStackOrder') }}</span>
              <button class="icn__lp-ibtn nodrag" type="button" :aria-label="$t('core.addLora')" :title="$t('core.addLora')"
                      @click.stop="addLora($event)">
                <IcIcon name="plus" :size="15" />
              </button>
            </div>
            <ul v-if="loras.length" class="lora-stack">
              <li v-for="(entry, i) in loras" :key="i" :class="{ 'is-off': entry.enabled === false }">
                <button class="icn__lp-switch nodrag" type="button" role="switch"
                        :aria-checked="entry.enabled !== false ? 'true' : 'false'"
                        :aria-label="entry.enabled === false ? $t('core.enableLora') : $t('core.disableLora')"
                        v-tip="entry.enabled === false ? $t('core.enableLora') : $t('core.disableLora')"
                        @click.stop="toggleLora(i)">
                  <span class="icn__lp-knob"></span>
                </button>
                <button class="icn__lp-sel nodrag" :class="{ 'is-open': loraSelIndex === i, 'is-empty': !entry.name }"
                        type="button" role="combobox" data-lora-sel
                        :aria-expanded="loraSelIndex === i ? 'true' : 'false'"
                        :aria-label="$t('core.selectLora')" :title="entry.name || $t('core.selectLora')"
                        @click.stop="toggleLoraSel(i, $event)">
                  <span class="icn__lp-selname">{{ shortLora(entry.name) || $t('core.selectLora') }}</span>
                  <IcIcon class="icn__lp-caret" name="chevron-down" :size="15" />
                </button>
                <span class="lora-strength">
                  <button class="icn__lp-wbtn nodrag" type="button" :title="$t('studio.loraLower')"
                          :aria-label="$t('studio.loraLowerFor', { name: shortLora(entry.name) })"
                          @click.stop="stepLora(i, -0.01)">
                    <IcIcon name="minus" :size="14" />
                  </button>
                  <input class="icn__lp-winput nodrag" type="text" inputmode="decimal" spellcheck="false"
                         :value="loraStrengthText(entry.strength)"
                         :aria-label="$t('studio.loraStrengthFor', { name: shortLora(entry.name) })"
                         @change.stop="setLoraStrength(i, $event.target.value)"
                         @keydown.enter.stop="$event.target.blur()" />
                  <button class="icn__lp-wbtn nodrag" type="button" :title="$t('studio.loraRaise')"
                          :aria-label="$t('studio.loraRaiseFor', { name: shortLora(entry.name) })"
                          @click.stop="stepLora(i, 0.01)">
                    <IcIcon name="plus" :size="14" />
                  </button>
                </span>
                <button class="icn__lp-ibtn nodrag" type="button" :title="$t('studio.loraRemove')"
                        :aria-label="$t('studio.loraRemoveName', { name: shortLora(entry.name) || $t('core.selectLora') })"
                        @click.stop="removeLora(i)">
                  <IcIcon name="trash-2" :size="15" />
                </button>
              </li>
            </ul>
            <p v-else class="lora-note">{{ $t('core.noLoraAddedYet') }}</p>
            <template v-if="enabledTriggers">
              <span class="icn__lp-sub">{{ $t('core.triggerWords') }}</span>
              <div class="icn__lp-triggers">{{ enabledTriggers }}</div>
            </template>
          </div>
        </div>
        <img v-else-if="hasMedia && displayKind === 'image'" class="icn__media" :src="url" alt="" draggable="false"
             @load="onImageLoad" />
        <video
          v-else-if="hasMedia && displayKind === 'video'"
          class="icn__media" :src="url" preload="metadata" playsinline controls
          style="pointer-events:auto"
          @loadedmetadata="onVideoMeta"
          @pointerdown="onVideoControlDown" @mousedown="onVideoControlDown"
          @click="onVideoControlDown" @dblclick.stop
        ></video>
        <template v-else-if="hasMedia && displayKind === 'audio'">
          <div class="icn__wave-host icn__wave-host--static" :ref="wave.host">
            <canvas :ref="wave.canvas" class="icn__wave"></canvas>
          </div>
          <audio
            class="icn__media-audio" :src="url" preload="metadata" controls
            style="position:absolute;left:0;right:0;bottom:0;width:100%;pointer-events:auto"
            @pointerdown.stop @mousedown.stop @click.stop @dblclick.stop
          ></audio>
        </template>
        <template v-else-if="showTextBody">
          <textarea v-if="editing" :ref="setEditor" v-model="draft"
                    class="icn__text-edit nodrag nopan" spellcheck="false"
                    @dblclick.stop @blur="commitEdit" @keydown="onEditKey"
                    @pointerdown.stop @mousedown.stop @wheel.stop></textarea>
          <div v-else class="icn__text comfy-markdown-content" @dblclick.stop="startEdit" v-html="textHtml"></div>
          <button v-if="!editing && hasDisplayText" type="button"
                  class="icn__text-copy nodrag nopan" v-tip="$t('media.copyPlainText')"
                  :aria-label="$t('media.copyPlainText')"
                  @pointerdown.stop @mousedown.stop @dblclick.stop @click.stop="copyText">
            <IcIcon name="copy" :size="14" />
          </button>
          <button v-if="!editing && hasDisplayText" type="button"
                  class="icn__text-copy icn__text-translate nodrag nopan"
                  :class="{ 'is-active': !!translated && !translating }"
                  v-tip="translating ? $t('trans.translating') : (translated ? $t('trans.showOriginal') : $t('trans.toLanguage', { lang: targetLangName }))"
                  :aria-label="translating ? $t('trans.translating') : (translated ? $t('trans.showOriginal') : $t('trans.toLanguage', { lang: targetLangName }))"
                  @pointerdown.stop @mousedown.stop @dblclick.stop @click.stop="toggleTranslate">
            <i v-if="translating" class="icon-[lucide--loader-circle] animate-spin motion-reduce:animate-none text-xs" aria-hidden="true"></i>
            <IcIcon v-else name="globe" :size="14" />
          </button>
          <div v-if="!editing && !hasDisplayText" class="icn__gen-empty icn__gen-empty--ghost">
            <IcIcon :name="emptyIcon" :size="emptyIconSize" />
          </div>
        </template>
        <!-- Empty nodes (generator or material) show only the glyph of their
             medium. Upload is a toolbar action (upload -> pickFile); the body
             carries no text hint and no big upload button. -->
        <div v-else v-show="data.status !== 'running'" class="icn__gen-empty"
             :style="studioNode || materialNode ? { '--ic-empty-size': emptyIconSize + 'px' } : null">
          <IcIcon :name="emptyIcon" :size="emptyIconSize" />
        </div>
        <input v-if="!isLora && canUpload" :ref="setFileInput" class="icn__file" type="file"
               :accept="acceptAttr" @change="onPicked" />

      </div>

      <!-- Generate node: the body above is IDENTICAL to an asset node (media
           fills the frame, upload placeholder, corner grips, ports). Only when
           the node is selected does this full parameter PANEL appear BELOW the
           body — mirroring the reference video-generator node: a tab row, a
           prompt input area, and a compact bottom parameter bar with a round
           send button. It lives outside .icn__body so overflow:hidden can't
           clip it. -->

      <div v-if="isGen" class="icn__genpanel nodrag nopan" :class="{ 'icn__gpv--studio': studioMode }" @pointerdown.stop @mousedown.stop @dblclick.stop>
        <!-- Wired assets: the SAME row the video generator uses, so a node in
             图像编辑 / 图像放大 / 背景移除 shows WHICH image is feeding it
             instead of leaving the user to read the wire on the canvas. -->
        <MediaSlots v-if="!studioMode" :slots="assetSlots" />
        <label v-if="(promptTextFields.length && !studioMode) || (studioMode && boxWiredAt(0) && !studioAudio)" class="icn__gpv-label">{{ studioMode ? $t('field.prompt') : textAreaLabel(promptTextFields[0], 0) }}<span v-if="boxWiredAt(0)" class="icn__gpa-wired" v-tip="wiredTextAt(0)"> · {{$t('core.textNodeConnected')}}</span></label>
        <div v-if="!studioMode" class="icn__gpv-input">
          <!-- "@" picker + rich prompt box: identical to the video generator
               (same markup, same handlers, same chip hover card). -->
          <div v-if="mention" class="icn__st-pop icn__gpv-atmenu"
               @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
            <button v-for="(item, i) in mention.items" :key="item.key" type="button"
                    class="icn__gpv-atitem" :class="{ 'is-on': i === mention.index }"
                    @mouseenter="hoverMention(i)" @mousedown.prevent @click.stop="pickMention(item)">
              <span class="icn__gpv-atthumb">
                <img v-if="item.thumb" :src="item.thumb" alt="" draggable="false" />
                <IcIcon v-else :name="item.kind === 'audio' ? 'volume' : 'play'" :size="12" />
              </span>
              <span class="icn__gpv-atlabel">@{{ item.label }}</span>
              <span class="icn__gpv-atname">{{ item.name }}</span>
            </button>
          </div>
          <div ref="promptEl" class="icn__gpv-rich" :contenteditable="!boxDisabledAt(0)"
               :class="{ 'is-wired': !!boxWiredAt(0), 'is-disabled': boxDisabledAt(0) }" spellcheck="false"
               :data-placeholder="wiredTextAt(0) || (noTextWorkflow ? $t('core.noWorkflowConnectedNoText') : (studioMode ? $t('core.describeWhatWantGenerate') : $t('core.describeWhatWantGenerateAdjust')))"
               @input="onPromptInput" @keydown="onPromptKeydown" @blur="closeMention"
               @compositionstart="onComposeStart" @compositionend="onComposeEnd"
               @paste.prevent="onPromptPaste"
               @mouseover="onRefOver" @mouseout="onRefOut" @mouseleave="onRefOut"
               @pointerdown.stop @mousedown.stop @dblclick.stop></div>
          <Teleport to="#infcanvas-root">
            <div v-if="refPreview" class="icn__gpv-preview icn__gpv-refprev"
                 :style="{ left: refPreview.left + 'px', top: refPreview.top + 'px' }"
                 @pointerdown.stop @mousedown.stop @wheel.stop>
              <img v-if="refPreview.kind === 'image' && refPreview.url"
                   class="icn__gpv-preview-media" :src="refPreview.url" alt="" draggable="false" />
              <video v-else-if="refPreview.kind === 'video' && refPreview.url"
                     class="icn__gpv-preview-media" :src="refPreview.url" autoplay loop playsinline></video>
              <template v-else-if="refPreview.kind === 'audio' && refPreview.url">
                <audio class="icn__gpv-preview-audio-hidden" :src="refPreview.url"
                       autoplay @loadedmetadata="onRefMeta"></audio>
                <div class="icn__gpv-preview-audio-meta">
                  <span class="icn__gpv-preview-audio-name">{{ refPreview.label }}</span>
                  <span class="icn__gpv-preview-audio-time">{{ refMetaDuration }}</span>
                </div>
              </template>
              <img v-else-if="refPreview.thumb"
                   class="icn__gpv-preview-media" :src="refPreview.thumb" alt="" draggable="false" />
              <div v-else class="icn__gpv-preview-media icn__gpv-refprev-ph">{{ refPreview.label }}</div>
              <div v-if="refPreview.kind !== 'audio'" class="icn__gpv-preview-name">{{ refPreview.label }}</div>
            </div>
          </Teleport>
        </div>
        <!-- Any further exposed multiline-text fields get their own box,
             in the workflow's own order, right under the rich editor. -->
        <div v-if="!studioMode && promptTextFields.length > 1" class="icn__gpv-extras">
          <label v-for="(field, i) in promptTextFields.slice(1)" :key="fieldId(field)" class="icn__gpa-box">
            <span class="icn__gpa-label">{{ textAreaLabel(field, i + 1) }}<span v-if="boxWiredAt(i + 1)" class="icn__gpa-wired" v-tip="wiredTextAt(i + 1)"> · {{$t('core.textNodeConnected')}}</span></span>
            <textarea class="icn__gpa-area icn__gpa-area--b" :value="boxWiredAt(i + 1) ? wiredTextAt(i + 1) : textAreaValue(field, i + 1)"
                      :disabled="boxDisabledAt(i + 1)"
                      :class="{ 'is-wired': !!boxWiredAt(i + 1) }"
                      :placeholder="boxWiredAt(i + 1) ? wiredTextAt(i + 1) : $t('core.enterContent')" spellcheck="false"
                      @input="setTextArea(field, i + 1, $event.target.value)"
                      @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
          </label>
        </div>
        <template v-if="studioMode">
          <div class="icn__st-main">
          <div class="icn__st-box" @pointerdown.stop @mousedown.stop @dblclick.stop>
            <div class="icn__st-pics pic-strip" :hidden="!studioRefs.length">
              <div v-for="r in studioPickViews" :key="r.id" class="pic-thumb"
                   :class="{ 'is-menu-open': stPop === 'role' && studioRolePick && studioRolePick.id === r.id }"
                   :data-role="r.kind === 'image' ? r.role : 'ref'"
                   :data-media="r.kind === 'image' ? null : r.kind"
                   :title="r.title"
                   @pointerenter="r.kind === 'audio' ? playStudioSound(r) : null"
                   @pointerleave="r.kind === 'audio' ? stopStudioSound() : null">
                <video v-if="r.kind === 'video'" :src="r.url" preload="metadata" tabindex="-1" :aria-label="r.label" playsinline muted></video>
                <span v-else-if="r.kind === 'audio'" class="pic-sound" role="img" :aria-label="r.label"><IcIcon :local="true" name="wave" :size="20" /></span>
                <img v-else :src="r.url" :alt="r.label" draggable="false" />
                <span class="pic-role"><template v-if="r.kind === 'video'"><IcIcon :local="true" name="play" :size="8" />{{ r.no }} · {{ r.seconds }}s</template><template v-else-if="r.kind === 'audio'">{{ r.no }} · {{ r.seconds }}s</template><template v-else>{{ r.tag || r.no }}</template></span>
                <span class="pic-use">
                  <button v-if="r.kind === 'image' && studioRoles.length > 1" class="ds-button" type="button" data-variant="textonly" data-size="icon-sm" aria-haspopup="menu" :aria-label="studioUseLabel" :title="studioUseLabel" data-st-pop="role" @click.stop="openStudioRole(r, $event)"><IcIcon :local="true" name="more" :size="14" /></button>
                  <button v-else class="ds-button" type="button" data-variant="textonly" data-size="icon-sm" aria-haspopup="dialog" :aria-label="$t('studio.trim') + ': ' + r.label" :title="$t('studio.trim')" data-st-pop="trim" :data-trims="r.id" @click.stop="openStudioClip(r, $event)"><IcIcon :local="true" name="scissors" :size="14" /></button>
                </span>
                <button class="ds-button" type="button" data-variant="textonly" data-size="icon-sm" :aria-label="$t('studio.removeItem', { name: r.label })" :title="$t('studio.removeItem', { name: r.label })" @click.stop="removeStudioPick(r.id)"><IcIcon :local="true" name="close" :size="12" /></button>
              </div>
              <button v-if="studioRefs.length > 1" class="ds-button" type="button" data-variant="textonly" data-size="icon" :aria-label="$t('studio.removeAll')" :title="$t('studio.removeAll')" @click.stop="clearStudioRefs()"><IcIcon :local="true" name="trash-2" :size="16" /></button>
            </div>
            <div v-if="!studioRemoveBackground && !studioImageUpscale && !studioVideoUpscale && !studioVideoInterpolate" class="icn__st-prompt">
              <textarea class="icn__st-textarea" :class="{ 'is-resized': stPromptH > 0 }" rows="2" spellcheck="false"
                :value="studioPromptValue" :disabled="studioPromptWired"
                :style="stPromptH ? { height: stPromptH + 'px' } : null"
                :placeholder="studioPromptWired ? studioPromptValue : (studioExtend ? $t('studio.extendPromptHint') : (studioImageExtend ? $t('studio.imageExtendPromptPlaceholder') : $t('core.describeWhatWantGenerate')))"
                :aria-label="$t('field.prompt')"
                @input="setStudioPrompt($event.target.value)"
                @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
              <button class="icn__st-grip" type="button" v-tip="$t('studio.resizeTip')"
                      :aria-label="$t('studio.resizeTip')"
                      @pointerdown.stop.prevent="onStudioGripDown($event)"
                      @pointermove.stop.prevent="onStudioGripMove($event)"
                      @pointerup.stop="onStudioGripUp($event)"
                      @pointercancel.stop="onStudioGripUp($event)"
                      @dblclick.stop.prevent="resetStudioPromptH()">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M10.5 5.5 5.5 10.5M10.5 9 9 10.5" /></svg>
              </button>
            </div>
            <!-- RMBG 3.0 subject_note: always visible; the writer reads it
                 (empty: the model decides what stays solid). -->
            <div v-if="studioRmbg3" class="icn__st-prompt">
              <textarea class="icn__st-textarea" :class="{ 'is-resized': stPromptH > 0 }" rows="2" spellcheck="false"
                :value="studioRmbg3Note"
                :style="stPromptH ? { height: stPromptH + 'px' } : null"
                :placeholder="$t('studio.rmbg3NotePlaceholder')"
                :aria-label="$t('studio.rmbg3Note')"
                @input="setStudioRmbg3Note($event.target.value)"
                @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
              <button class="icn__st-grip" type="button" v-tip="$t('studio.resizeTip')"
                      :aria-label="$t('studio.resizeTip')"
                      @pointerdown.stop.prevent="onStudioGripDown($event)"
                      @pointermove.stop.prevent="onStudioGripMove($event)"
                      @pointerup.stop="onStudioGripUp($event)"
                      @pointercancel.stop="onStudioGripUp($event)"
                      @dblclick.stop.prevent="resetStudioPromptH()">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M10.5 5.5 5.5 10.5M10.5 9 9 10.5" /></svg>
              </button>
            </div>
            <div v-if="studioHasSecondBox" class="icn__st-prompt">
              <textarea class="icn__st-textarea" :class="{ 'is-resized': stLyricsH > 0 }" rows="2" spellcheck="false"
                :value="studioLyricsValue" :disabled="studioLyricsWired"
                :style="stLyricsH ? { height: stLyricsH + 'px' } : null"
                :placeholder="studioLyricsWired ? studioLyricsValue : $t('prompt.writeLyricsLineLineUse')"
                :aria-label="$t('field.lyrics')"
                @input="setStudioLyrics($event.target.value)"
                @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop></textarea>
              <button class="icn__st-grip" type="button" data-grip="lyrics" v-tip="$t('studio.resizeTip')"
                      :aria-label="$t('studio.resizeTip')"
                      @pointerdown.stop.prevent="onStudioGripDown($event)"
                      @pointermove.stop.prevent="onStudioGripMove($event)"
                      @pointerup.stop="onStudioGripUp($event)"
                      @pointercancel.stop="onStudioGripUp($event)"
                      @dblclick.stop.prevent="resetStudioPromptH('lyrics')">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M10.5 5.5 5.5 10.5M10.5 9 9 10.5" /></svg>
              </button>
            </div>
          </div>
          <div ref="stPopHostEl" class="icn__st-rowbox" @pointerdown.stop @mousedown.stop @dblclick.stop>
            <button class="icn__st-rowarrow is-left" type="button" :hidden="stRowLeftHidden"
                    v-tip="$t('studio.rowEarlier')" :aria-label="$t('studio.rowEarlier')"
                    @click.stop="scrollStRow(-240)">
              <IcIcon :local="true" name="chevron-left" :size="14" />
            </button>
            <div ref="stRowEl" class="icn__st-row" @scroll.passive="syncStRowArrows">
            <button class="icn__st-btn" type="button" data-st-pop="model" role="button" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'model' ? 'true' : 'false'"
                    v-tip="$t('field.model')" :aria-label="$t('field.model')"
                    @click.stop="openStPop('model', $event)">
              <span class="model-face">
                <span class="model-logo" aria-hidden="true">
                  <img v-if="studioMakerLogo(studioInfo.maker)" :src="studioMakerLogo(studioInfo.maker)" alt="" />
                  <IcIcon v-else :local="true" name="ai-model" :size="14" />
                </span>
                <span class="model-name">{{ studioInfo.name }}</span>
                <IcIcon :local="true" name="chevron-down" :size="16" />
              </span>
            </button>
            <button v-if="studioImageUpscale || studioVideoInterpolateVariantAvailable || studioVideoDmadVariantAvailable" class="icn__st-btn" type="button" data-st-pop="upscaleVariant" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'upscaleVariant' ? 'true' : 'false'"
                    v-tip="$t(studioVideoDmadVariantAvailable ? 'studio.videoDmadVariant' : (studioVideoInterpolate ? 'studio.videoInterpolateVariant' : 'studio.imageUpscaleVariant'))" :aria-label="$t(studioVideoDmadVariantAvailable ? 'studio.videoDmadVariant' : (studioVideoInterpolate ? 'studio.videoInterpolateVariant' : 'studio.imageUpscaleVariant'))"
                    @click.stop="openStPop('upscaleVariant', $event)">
              <span class="model-face">
                <span class="model-name">{{ studioUpscaleVariantWord }}</span>
                <IcIcon :local="true" name="chevron-down" :size="16" />
              </span>
            </button>
            <button v-if="studioRefImageSizeAvailable" class="icn__st-btn" type="button" data-st-pop="refImageSize" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'refImageSize' ? 'true' : 'false'"
                    v-tip="$t('studio.videoRefImageSize')" :aria-label="$t('studio.videoRefImageSize')"
                    @click.stop="openStPop('refImageSize', $event)">
              <span class="model-face">
                <span class="model-name">{{ studioRefImageSize }}</span>
                <IcIcon :local="true" name="chevron-down" :size="16" />
              </span>
            </button>
            <button v-if="studioImageUpscale || (studioVideoUpscale && studioScales.length > 0) || (studioVideoInterpolate && studioScales.length > 0)" class="icn__st-btn" type="button" data-st-pop="upscaleScale" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'upscaleScale' ? 'true' : 'false'"
                    v-tip="$t(studioVideoInterpolate ? 'studio.videoInterpolateScale' : (studioVideoUpscale ? 'studio.videoUpscaleScale' : 'studio.imageUpscaleScale'))" :aria-label="$t(studioVideoInterpolate ? 'studio.videoInterpolateScale' : (studioVideoUpscale ? 'studio.videoUpscaleScale' : 'studio.imageUpscaleScale'))"
                    @click.stop="openStPop('upscaleScale', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="image-upscale" :size="14" />
                <span class="model-name">{{ studioScaleWord }}</span>
              </span>
            </button>
            <button v-if="studioFpsMultiplierAvailable" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioFpsMultiplier ? 'true' : 'false'"
                    :data-variant="studioFpsMultiplier ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('studio.videoInterpolateFpsMultiplier')"
                    v-tip="$t('studio.videoInterpolateFpsMultiplierTip')"
                    @click.stop="toggleStudioFpsMultiplier()">
              <IcIcon :local="true" name="gauge" :size="14" />
            </button>
            <button v-if="studioColorMethods.length > 0" class="icn__st-btn" type="button" data-st-pop="colorMethod" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'colorMethod' ? 'true' : 'false'"
                    v-tip="$t('studio.upscaleColorCorrection')" :aria-label="$t('studio.upscaleColorCorrection')"
                    @click.stop="openStPop('colorMethod', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="aperture" :size="14" />
                <span class="model-name">{{ studioColorMethodLabel(studioColorMethod) }}</span>
              </span>
            </button>
            <button v-if="studioSplitLatentAvailable" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioSplitLatent ? 'true' : 'false'"
                    :data-variant="studioSplitLatent ? 'inverted' : null"
                    v-tip="$t('studio.upscaleSplitLatentTip')" :aria-label="$t('studio.upscaleSplitLatent')"
                    @click.stop="toggleStudioSplitLatent()">
              <span class="model-face">
                <IcIcon :local="true" name="blocks" :size="14" />
                <span class="model-name">{{ $t('studio.upscaleSplitLatent') }}</span>
              </span>
            </button>
            <button v-if="studioText" class="icn__st-btn" type="button" data-st-pop="maxLength" :aria-haspopup="'dialog'"
                    :aria-expanded="stPop === 'maxLength' ? 'true' : 'false'"
                    v-tip="$t('field.maxLength')" :aria-label="$t('field.maxLength')"
                    @click.stop="openStPop('maxLength', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="ruler" :size="14" />
                <span class="model-name">{{ studioMaxLength }}</span>
              </span>
            </button>
            <button v-if="!studioAudio && !studioText && !studioExtend && !studioImageExtend && !studioRemoveBackground && !studioImageUpscale && !studioVideoUpscale && !studioVideoInterpolate" class="icn__st-btn" type="button" data-st-pop="ratio" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'ratio' ? 'true' : 'false'"
                    v-tip="$t('core.ratio')" :aria-label="$t('core.ratio')"
                    @click.stop="openStPop('ratio', $event)">
              <span class="model-face">
                <span class="ratio-shape">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect :x="studioRatioRect.x" :y="studioRatioRect.y" :width="studioRatioRect.w" :height="studioRatioRect.h" rx="1.5" /></svg>
                </span>
                <span class="model-name">{{ studioRatioWord(studioRatio) }}</span>
              </span>
            </button>
            <button v-if="studioImageExtend" class="icn__st-btn" type="button" data-st-pop="frame" :aria-haspopup="'dialog'"
                    :aria-expanded="stPop === 'frame' ? 'true' : 'false'"
                    v-tip="$t('studio.imageExtendFrameTip')" :aria-label="$t('studio.imageExtendFrame')"
                    @click.stop="openStPop('frame', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="image-upscale" :size="14" />
                <span class="model-name">{{ studioExtendFrame.word }}</span>
              </span>
            </button>
            <button v-if="studioSizes.length > 1" class="icn__st-btn" type="button" data-st-pop="size"
                    :aria-haspopup="'listbox'" :aria-expanded="stPop === 'size' ? 'true' : 'false'"
                    v-tip="studioExtend ? $t('studio.extendQuality') : $t('studio.size')" :aria-label="studioExtend ? $t('studio.extendQuality') : $t('studio.size')"
                    @click.stop="openStPop('size', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="gem" :size="14" />
                <span class="model-name">{{ studioSizeWord }}</span>
              </span>
            </button>
            <button v-if="studioVideo || studioAudio || studioExtend" class="ds-button icn__st-btn icn__st-duration" type="button" data-st-pop="duration"
                    data-size="md" aria-haspopup="dialog" :aria-expanded="stPop === 'duration' ? 'true' : 'false'"
                    v-tip="studioExtend ? $t('studio.extendAddSeconds') : $t('studio.seconds')" :aria-label="studioExtend ? $t('studio.extendAddSeconds') : $t('studio.seconds')"
                    @click.stop="openStPop('duration', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="clock" :size="14" />
                <span class="model-name">{{ studioExtend ? '+' : '' }}{{ studioSeconds }}s</span>
              </span>
            </button>
            <button class="icn__st-btn icn__st-seed" type="button" data-st-pop="seed" :aria-haspopup="'dialog'"
                    :aria-expanded="stPop === 'seed' ? 'true' : 'false'"
                    v-tip="$t('field.seed') + ' · ' + studioSeedModeLabel(studioSeedMode)"
                    :aria-label="$t('field.seed') + ' · ' + studioSeedModeLabel(studioSeedMode)"
                    @click.stop="openStPop('seed', $event)">
              <span class="model-face">
                <span class="seed-mark" aria-hidden="true">
                  <IcIcon :local="true" v-if="studioSeedMode === 'random'" name="shuffle" :size="14" />
                  <IcIcon :local="true" v-else-if="studioSeedMode === 'fixed'" name="pencil-off" :size="14" />
                  <template v-else-if="studioSeedMode === 'up'">+1</template>
                  <template v-else>−1</template>
                </span>
                <span class="model-name">{{ studioSeed === '' ? $t('field.seed') : studioSeed }}</span>
              </span>
            </button>
            <button v-if="studioExtend" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioExtendSound ? 'true' : 'false'"
                    :data-variant="studioExtendSound ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('studio.extendSound')"
                    v-tip="$t('studio.extendSoundTip')"
                    @click.stop="toggleStudioExtendSound()">
              <IcIcon :local="true" :name="studioExtendSound ? 'volume-2' : 'volume-x'" :size="14" />
            </button>
            <button v-if="studioExtend" class="icn__st-btn" type="button" data-st-pop="out" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'out' ? 'true' : 'false'"
                    v-tip="$t('studio.extendOut')" :aria-label="$t('studio.extendOut')"
                    @click.stop="openStPop('out', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="layers" :size="14" />
                <span class="model-name">{{ studioExtendOut === 'new' ? $t('studio.extendNewClip') : $t('studio.extendWhole') }}</span>
              </span>
            </button>
            <button v-if="studioTuneAvailable" class="icn__st-btn" type="button" data-st-pop="tune" :aria-haspopup="'dialog'"
                    :aria-expanded="stPop === 'tune' ? 'true' : 'false'"
                    v-tip="$t('studio.extendTuneTip')" :aria-label="$t('studio.extendTune')"
                    @click.stop="openStPop('tune', $event)">
              <IcIcon :local="true" name="settings-2" :size="14" />
            </button>
            <!-- RMBG 3.0 only: MOSS 9B reader writes the subject note
                 (overwrites the box above with an editable note). -->
            <button v-if="studioRmbg3" class="icn__st-btn" type="button" :aria-busy="stRmbg3Describing ? 'true' : 'false'"
                    :aria-label="$t('studio.rmbg3Describe')" :disabled="stRmbg3Describing || stEnhancing || !!studioRunIssue"
                    v-tip="$t('studio.rmbg3DescribeTip')" @click.stop="studioRmbg3Describe()">
              <span class="cs-spin"></span><IcIcon :local="true" name="eye" :size="14" />
            </button>
            <button v-if="studioThinkingAvailable" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioThinking ? 'true' : 'false'"
                    :data-variant="studioThinking ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('field.thinking')"
                    v-tip="$t('studio.thinkingTip')"
                    @click.stop="toggleStudioThinking()">
              <IcIcon :local="true" name="brain" :size="14" />
            </button>
            <button v-if="studioAudio" class="icn__st-btn" type="button" data-st-pop="format" :aria-haspopup="'listbox'"
                    :aria-expanded="stPop === 'format' ? 'true' : 'false'"
                    v-tip="$t('studio.format')" :aria-label="$t('studio.format')"
                    @click.stop="openStPop('format', $event)">
              <span class="model-face">
                <IcIcon :local="true" name="save-plus" :size="14" />
                <span class="model-name">{{ studioFormat.toUpperCase() }}</span>
              </span>
            </button>
            <button v-if="studioTurboAvailable" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioTurbo ? 'true' : 'false'"
                    :data-variant="studioTurbo ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('studio.turbo')"
                    v-tip="studioExtend ? $t('studio.extendTurboTip') : $t('studio.turboTip')"
                    @click.stop="toggleStudioTurbo()">
              <IcIcon :local="true" name="bolt" :size="14" />
            </button>
            <!-- MOSS Image only: SFT/Base icon switch (ON = SFT by default;
                 plain generation only, hidden and forced to SFT in edit mode)
                 plus the manual SLG switch. -->
            <button v-if="studioMossVariant" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioMossSft ? 'true' : 'false'"
                    :data-variant="studioMossSft ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('studio.mossVariant')"
                    v-tip="$t('studio.mossVariantTip')"
                    @click.stop="toggleStudioMossBase()">
              <IcIcon :local="true" name="image-sparkles" :size="14" />
            </button>
            <button v-if="studioMossSlgAvailable" class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioMossSlg ? 'true' : 'false'"
                    :data-variant="studioMossSlg ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('studio.mossSlg')"
                    v-tip="$t('studio.mossSlgTip')"
                    @click.stop="toggleStudioMossSlg()">
              <IcIcon :local="true" name="layers-minus" :size="14" />
            </button>
            <button class="icn__st-btn" type="button" role="switch"
                    :aria-checked="studioCleanup ? 'true' : 'false'"
                    :data-variant="studioCleanup ? 'inverted' : null"
                    data-size="icon"
                    :aria-label="$t('studio.cleanup')"
                    v-tip="$t('studio.cleanupTip')"
                    @click.stop="toggleStudioCleanup()">
              <IcIcon :local="true" name="st-brush-cleaning" :size="14" />
            </button>
            <button v-if="studioImageExtend" class="icn__st-btn" type="button" :aria-busy="stEnhancing ? 'true' : 'false'"
                    data-size="icon"
                    :aria-label="$t('studio.enhance')" :disabled="stEnhancing || stDescribing || !!studioRunIssue"
                    v-tip="$t('studio.imageExtendEnhanceTip')" @click.stop="studioEnhance()">
              <span class="cs-spin"></span><IcIcon :local="true" name="magic" :size="14" />
            </button>
            <button v-if="studioImageExtend" class="icn__st-btn" type="button" :aria-busy="stDescribing ? 'true' : 'false'"
                    data-size="icon"
                    :aria-label="$t('studio.imageExtendDescribe')" :disabled="stDescribing || stEnhancing || !!studioRunIssue"
                    v-tip="$t('studio.imageExtendDescribeTip')" @click.stop="studioDescribe()">
              <span class="cs-spin"></span><IcIcon :local="true" name="eye" :size="14" />
            </button>
            <button v-if="studioInfo.writer && !studioImageExtend" class="icn__st-btn" type="button" :aria-busy="stEnhancing ? 'true' : 'false'"
                    data-size="icon"
                    :aria-label="$t('studio.enhance')"
                    :disabled="stEnhancing || !!studioRunIssue" v-tip="$t('studio.enhanceTip')" @click.stop="studioEnhance()">
              <span class="cs-spin"></span><IcIcon :local="true" name="magic" :size="14" />
            </button>
            </div>
            <button class="icn__st-rowarrow is-right" type="button" :hidden="stRowRightHidden"
                    v-tip="$t('studio.rowLater')" :aria-label="$t('studio.rowLater')"
                    @click.stop="scrollStRow(240)">
              <IcIcon :local="true" name="chevron-right" :size="14" />
            </button>
      <!-- Studio popovers: model catalog, aspect ratio grid, quality size,
           seed + after-run mode, and the clip editor. Mounted INSIDE the
           Studio button row (.icn__st-rowbox): a real child of the main
           menu, so it moves with the node and follows canvas zoom. The
           generator panel inverse-scales as a whole, so panel CSS px are
           1:1 with screen px and no --ic-iz is needed here. -->
        <div v-if="stPop" ref="stPopEl" class="icn__st-pop" :class="'icn__st-pop--' + stPop" :style="stPopStyle"
             @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop @click.stop>
          <template v-if="stPop === 'model'">
            <input ref="stSearchEl" v-model="stModelQuery" class="ds-input" type="text" spellcheck="false"
                   :placeholder="$t('studio.modelSearch')" :aria-label="$t('studio.modelSearch')" />
            <div class="model-list" role="listbox" :aria-label="$t('field.model')">
              <template v-if="studioFilteredModels.length">
                <div class="model-group">{{ $t('studio.groupOpen') }}</div>
                <button v-for="m in studioFilteredModels" :key="m.id" class="model-item" type="button" role="option"
                        :aria-selected="m.id === studioModel ? 'true' : 'false'"
                        @click.stop="pickStudioModel(m.id)">
                  <span class="model-logo" aria-hidden="true">
                    <img v-if="studioMakerLogo(m.maker)" :src="studioMakerLogo(m.maker)" alt="" />
                    <IcIcon v-else :local="true" name="ai-model" :size="14" />
                  </span>
                  <span class="model-text">
                    <span class="model-line">
                      <span class="model-name">{{ m.name }}</span>
                      <span v-if="m.tag === 'new'" class="model-tag">{{ $t('studio.tagNew') }}</span>
                    </span>
                    <span class="model-note">
                      <span v-for="f in studioModelFacts(m)" :key="f.icon + ':' + f.text" class="model-fact">
                        <IcIcon :local="true" :name="f.icon" :size="12" /><span v-if="f.text">{{ f.text }}</span>
                      </span>
                    </span>
                  </span>
                  <span class="model-maker">{{ m.maker }}</span>
                  <span class="model-check"><IcIcon :local="true" v-if="m.id === studioModel" name="st-check" :size="16" /></span>
                </button>
              </template>
              <p v-else class="model-none">{{ $t('studio.noModels') }}</p>
            </div>
          </template>
          <template v-else-if="stPop === 'ratio'">
            <div class="pop-title">{{ $t('studio.ratioTitle') }}</div>
            <div class="pop-grid" :style="{ '--cols': 2 }">
              <button v-for="opt in studioRatioOptions" :key="opt.value" class="model-item" type="button" role="option"
                      :aria-selected="opt.value === studioRatio ? 'true' : 'false'"
                      :aria-label="opt.value + ', ' + studioRatioWord(opt.value)"
                      @click.stop="pickStudioRatio(opt.value)">
                <span class="ratio-shape">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect :x="opt.rect.x" :y="opt.rect.y" :width="opt.rect.w" :height="opt.rect.h" rx="1.5" /></svg>
                </span>
                <span class="ratio-value">{{ studioRatioWord(opt.value) }}</span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'duration'">
            <div class="scrub-head">
              <span class="pop-title">{{ studioExtend ? $t('studio.extendAddSeconds') : $t('studio.seconds') }}</span>
              <b class="scrub-now">{{ studioSeconds }}s</b>
            </div>
            <input class="ds-slider" type="range" :min="studioMinSeconds" :max="studioMaxSeconds" step="1"
                   :value="studioSeconds" :aria-label="studioExtend ? $t('studio.extendAddSeconds') : $t('studio.seconds')"
                   @input.stop="setStudioSeconds($event.target.value)"
                   @change.stop="setStudioSeconds($event.target.value)" />
            <div class="scrub-ends">
              <span>{{ studioMinSeconds }}s</span>
              <span>{{ studioMaxSeconds }}s</span>
            </div>
          </template>
          <template v-else-if="stPop === 'maxLength'">
            <div class="scrub-head">
              <span class="pop-title">{{ $t('field.maxLength') }}</span>
              <b class="scrub-now">{{ studioMaxLength }}</b>
            </div>
            <input class="ds-slider" type="range" :min="studioMaxLengthMin" :max="studioMaxLengthMax" step="1"
                   :value="studioMaxLength" :aria-label="$t('field.maxLength')"
                   v-tip="$t('studio.maxLengthTip')"
                   @input.stop="setStudioMaxLength($event.target.value)"
                   @change.stop="setStudioMaxLength($event.target.value)" />
            <div class="scrub-ends">
              <span>{{ studioMaxLengthMin }}</span>
              <span>{{ studioMaxLengthMax }}</span>
            </div>
          </template>
          <template v-else-if="stPop === 'size'">
            <div class="pop-title">{{ studioExtend ? $t('studio.extendQuality') : $t('studio.size') }}</div>
            <div class="model-list" role="listbox">
              <button v-for="sz in studioSizes" :key="sz" class="model-item" type="button" role="option"
                      :aria-selected="sz === studioSize ? 'true' : 'false'"
                      @click.stop="pickStudioSize(sz)">
                <span class="ratio-value">{{ String(sz).toUpperCase() }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="sz === studioSize" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'format'">
            <div class="pop-title">{{ $t('studio.format') }}</div>
            <div class="model-list" role="listbox">
              <button v-for="fmt in studioAudioFormats" :key="fmt" class="model-item" type="button" role="option"
                      :aria-selected="fmt === studioFormat ? 'true' : 'false'"
                      @click.stop="pickStudioFormat(fmt)">
                <span class="ratio-value">{{ fmt.toUpperCase() }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="fmt === studioFormat" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'seed'">
            <div class="pop-title">{{ $t('field.seed') }}</div>
            <input class="ds-input" type="text" inputmode="numeric" spellcheck="false"
                   :value="studioSeed" :aria-label="$t('field.seed')" :placeholder="$t('studio.random')"
                   @input="onStudioSeedInput($event)" />
            <div class="pop-title">{{ $t('studio.seedAfter') }}</div>
            <div class="model-list" role="listbox">
              <button v-for="m in studioSeedModes" :key="m.value" class="model-item" type="button" role="option"
                      :aria-selected="m.value === studioSeedMode ? 'true' : 'false'"
                      @click.stop="pickStudioSeedMode(m.value)">
                <span class="seed-mark" aria-hidden="true">
                  <IcIcon :local="true" v-if="m.value === 'random'" name="shuffle" :size="14" />
                  <IcIcon :local="true" v-else-if="m.value === 'fixed'" name="pencil-off" :size="14" />
                  <template v-else-if="m.value === 'up'">+1</template>
                  <template v-else>−1</template>
                </span>
                <span class="ratio-value">{{ studioSeedModeLabel(m.value) }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="m.value === studioSeedMode" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'out'">
            <div class="pop-title">{{ $t('studio.extendOut') }}</div>
            <div class="model-list" role="listbox" :aria-label="$t('studio.extendOut')">
              <button class="model-item" type="button" role="option"
                      :aria-selected="studioExtendOut === 'join' ? 'true' : 'false'"
                      @click.stop="pickStudioExtendOut('join')">
                <span class="model-text">
                  <span class="model-line"><span class="model-name">{{ $t('studio.extendWhole') }}</span></span>
                  <span class="model-note">{{ $t('studio.extendWholeNote') }}</span>
                </span>
                <span class="model-check"><IcIcon :local="true" v-if="studioExtendOut === 'join'" name="st-check" :size="16" /></span>
              </button>
              <button class="model-item" type="button" role="option"
                      :aria-selected="studioExtendOut === 'new' ? 'true' : 'false'"
                      @click.stop="pickStudioExtendOut('new')">
                <span class="model-text">
                  <span class="model-line"><span class="model-name">{{ $t('studio.extendNewClip') }}</span></span>
                  <span class="model-note">{{ $t('studio.extendNewClipNote', { secs: studioSeconds }) }}</span>
                </span>
                <span class="model-check"><IcIcon :local="true" v-if="studioExtendOut === 'new'" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'upscaleVariant'">
            <div class="pop-title">{{ $t(studioVideoDmadVariantAvailable ? 'studio.videoDmadVariant' : (studioVideoInterpolate ? 'studio.videoInterpolateVariant' : 'studio.imageUpscaleVariant')) }}</div>
            <div class="model-list" role="listbox" :aria-label="$t(studioVideoDmadVariantAvailable ? 'studio.videoDmadVariant' : (studioVideoInterpolate ? 'studio.videoInterpolateVariant' : 'studio.imageUpscaleVariant'))">
              <button v-for="v in studioUpscaleVariants" :key="v.id" class="model-item" type="button" role="option"
                      :aria-selected="v.id === studioUpscaleVariant ? 'true' : 'false'"
                      @click.stop="pickStudioUpscaleVariant(v.id)">
                <span class="ratio-value">{{ v.label }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="v.id === studioUpscaleVariant" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'refImageSize'">
            <div class="pop-title">{{ $t('studio.videoRefImageSize') }}</div>
            <div class="model-list" role="listbox" :aria-label="$t('studio.videoRefImageSize')">
              <button v-for="size in studioRefImageSizeOptions" :key="size" class="model-item" type="button" role="option"
                      :aria-selected="size === studioRefImageSize ? 'true' : 'false'"
                      @click.stop="pickStudioRefImageSize(size)">
                <span class="ratio-value">{{ size }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="size === studioRefImageSize" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'upscaleScale'">
            <div class="pop-title">{{ $t(studioVideoInterpolate ? 'studio.videoInterpolateScale' : (studioVideoUpscale ? 'studio.videoUpscaleScale' : 'studio.imageUpscaleScale')) }}</div>
            <div class="model-list" role="listbox" :aria-label="$t(studioVideoInterpolate ? 'studio.videoInterpolateScale' : (studioVideoUpscale ? 'studio.videoUpscaleScale' : 'studio.imageUpscaleScale'))">
              <button v-for="n in studioScales" :key="n" class="model-item" type="button" role="option"
                      :aria-selected="n === studioScale ? 'true' : 'false'"
                      @click.stop="pickStudioScale(n)">
                <span class="ratio-value">{{ n }}x</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="n === studioScale" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'colorMethod'">
            <div class="pop-title">{{ $t('studio.upscaleColorCorrection') }}</div>
            <div class="model-list" role="listbox" :aria-label="$t('studio.upscaleColorCorrection')">
              <button v-for="m in studioColorMethods" :key="m" class="model-item" type="button" role="option"
                      :aria-selected="m === studioColorMethod ? 'true' : 'false'"
                      @click.stop="pickStudioColorMethod(m)">
                <span class="ratio-value">{{ studioColorMethodLabel(m) }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="m === studioColorMethod" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'tune'">
            <!-- Each field is gated by the picked model's advanced() whitelist:
                 e.g. Ideogram has no scheduler/CFG, Qwen Turbo only sampler. -->
            <template v-if="studioAdvanced.includes('sampler')">
              <div class="pop-title">{{ $t('studio.extendSampler') }}</div>
              <div class="model-list" style="max-height: 180px" role="listbox" :aria-label="$t('studio.extendSampler')">
                <button v-for="name in studioSamplerOptions" :key="name" class="model-item" type="button" role="option"
                        :aria-selected="name === studioTune.sampler ? 'true' : 'false'"
                        @click.stop="pickStudioSampler(name)">
                  <span class="ratio-value">{{ name }}</span>
                  <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="name === studioTune.sampler" name="st-check" :size="16" /></span>
                </button>
              </div>
            </template>
            <template v-if="studioAdvanced.includes('scheduler')">
              <div class="pop-title">{{ $t('studio.extendScheduler') }}</div>
              <div class="model-list" style="max-height: 150px" role="listbox" :aria-label="$t('studio.extendScheduler')">
                <button v-for="name in studioSchedulerOptions" :key="name" class="model-item" type="button" role="option"
                        :aria-selected="name === studioTune.scheduler ? 'true' : 'false'"
                        @click.stop="pickStudioScheduler(name)">
                  <span class="ratio-value">{{ studioSchedulerLabel(name) }}</span>
                  <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="name === studioTune.scheduler" name="st-check" :size="16" /></span>
                </button>
              </div>
            </template>
            <template v-if="studioAdvanced.includes('steps')">
              <div class="pop-title">{{ $t('studio.extendSteps') }}</div>
              <input class="ds-input" type="text" inputmode="numeric" spellcheck="false"
                     :value="studioTune.steps" :aria-label="$t('studio.extendSteps')"
                     @input="onStudioStepsInput($event)" />
            </template>
            <template v-if="studioAdvanced.includes('cfg')">
              <div class="pop-title">{{ $t('field.cfg') }}</div>
              <input class="ds-input" type="text" inputmode="decimal" spellcheck="false"
                     :value="studioTune.cfg" :aria-label="$t('field.cfg')"
                     @input="onStudioCfgInput($event)" />
            </template>
          </template>
          <template v-else-if="stPop === 'frame'">
            <div class="icn__st-fe">
              <div v-if="studioExtendFrame.pic.ready" class="icn__st-fe-stage">
                <div ref="stFrEl" class="icn__st-fr" :class="{ 'is-dragging': !!studioExtendFrame.dragging }"
                     :style="{ '--ar': studioExtendFrame.fit.ar }">
                  <img class="icn__st-fr-pic" :src="studioExtendFrame.pic.url" alt="" draggable="false"
                       :style="studioExtendFrame.dragStyle || studioExtendFrame.fit.pic"
                       @load="onStPicLoad"
                       @pointerdown="stFrameGrab($event, 'move')"
                       @pointermove="stFramePull" @pointerup="stFrameRelease" @pointercancel="stFrameRelease" />
                  <template v-for="lb in studioExtendFrame.fit.labels" :key="lb.side">
                    <span v-if="lb.show" class="icn__st-fr-n" :data-side="lb.side" :style="lb.style">{{ lb.text }}</span>
                  </template>
                  <span class="icn__st-fr-size" v-tip="$t('studio.imageExtendResultSize')">{{ studioExtendFrame.out.w }} × {{ studioExtendFrame.out.h }}</span>
                  <span v-for="side in ['l', 't', 'r', 'b']" :key="side" class="icn__st-fr-h" :data-side="side" tabindex="0" role="slider"
                        :aria-label="side" @pointerdown.stop="stFrameGrab($event, side)"
                        @pointermove="stFramePull" @pointerup="stFrameRelease" @pointercancel="stFrameRelease"
                        @keydown="stFrameKey($event, side)"></span>
                  <span v-for="corner in ['nw', 'ne', 'sw', 'se']" :key="corner" class="icn__st-fr-c" :data-corner="corner" tabindex="0" role="slider"
                        :aria-label="corner" @pointerdown.stop="stFrameGrab($event, corner)"
                        @pointermove="stFramePull" @pointerup="stFrameRelease" @pointercancel="stFrameRelease"
                        @keydown="stFrameKey($event, corner)"></span>
                </div>
              </div>
              <div v-else class="icn__st-fe-empty">{{ $t('studio.imageExtendNeedPicture') }}</div>
            </div>
            <div class="icn__st-fe-bar">
              <div class="icn__st-fe-row">
                <span class="icn__st-fe-tools">
                  <span class="icn__st-fe-tool">
                    <button class="icn__st-btn" type="button" :aria-expanded="studioExtendFrame.shapeMenu ? 'true' : 'false'"
                            v-tip="$t('studio.imageExtendRatio')" :aria-label="$t('studio.imageExtendRatio')"
                            @click.stop="toggleStShapeMenu()">
                      <span class="model-face">
                        <span class="ratio-shape" aria-hidden="true">
                          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5"><rect :x="studioExtendFrame.shapeRect.x" :y="studioExtendFrame.shapeRect.y" :width="studioExtendFrame.shapeRect.w" :height="studioExtendFrame.shapeRect.h" rx="1.5" /></svg>
                        </span>
                        <span class="model-name">{{ studioExtendFrame.word }}</span>
                      </span>
                    </button>
                    <div v-if="studioExtendFrame.shapeMenu" class="icn__st-pop icn__st-fe-menu" role="listbox" :aria-label="$t('studio.imageExtendRatio')">
                      <div class="pop-title">{{ $t('studio.imageExtendRatio') }}</div>
                      <div class="pop-grid" :style="{ '--cols': 2 }">
                        <button v-for="sh in studioExtendFrame.shapes" :key="sh.value" class="model-item" type="button" role="option"
                                :aria-selected="studioExtendFrame.shape === sh.value ? 'true' : 'false'"
                                :aria-label="sh.label"
                                @click.stop="pickStShape(sh.value)">
                          <span class="ratio-shape">
                            <svg v-if="sh.rect" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect :x="sh.rect.x" :y="sh.rect.y" :width="sh.rect.w" :height="sh.rect.h" rx="1.5" /></svg>
                            <IcIcon v-else :local="true" name="st-image" :size="14" />
                          </span>
                          <span class="ratio-value">{{ sh.label }}</span>
                        </button>
                      </div>
                    </div>
                  </span>
                  <span class="icn__st-fe-tool">
                    <button class="icn__st-btn" type="button" :aria-expanded="studioExtendFrame.scaleMenu ? 'true' : 'false'"
                            v-tip="$t('studio.imageExtendScale')" :aria-label="$t('studio.imageExtendScale')"
                            @click.stop="toggleStScaleMenu()">
                      <span class="model-face">
                        <IcIcon :local="true" name="scaling" :size="14" />
                        <span class="model-name">{{ studioExtendFrame.scaleText }}</span>
                      </span>
                    </button>
                    <div v-if="studioExtendFrame.scaleMenu" class="icn__st-pop icn__st-fe-menu" role="listbox" :aria-label="$t('studio.imageExtendScale')">
                      <div class="pop-title">{{ $t('studio.imageExtendScale') }}</div>
                      <button v-for="s in studioExtendFrame.scales" :key="s.value" class="model-item" type="button" role="option"
                              :disabled="s.off" :aria-selected="s.on ? 'true' : 'false'" @click.stop="pickStScale(s.value)">
                        <span class="ratio-value">{{ s.text }}</span>
                        <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="s.on" name="st-check" :size="16" /></span>
                      </button>
                    </div>
                  </span>
                </span>
                <span class="icn__st-fe-dock">
                  <button class="icn__st-btn" type="button" :disabled="!studioExtendFrame.can.center"
                          :aria-label="$t('studio.imageExtendCenter')" v-tip="$t('studio.imageExtendCenter')" @click.stop="stFrameCenter()">
                    <span class="model-face"><IcIcon :local="true" name="center" :size="14" /><span class="model-name">{{ $t('studio.imageExtendCenter') }}</span></span>
                  </button>
                  <button class="icn__st-btn" type="button" :disabled="!studioExtendFrame.can.undo"
                          :aria-label="$t('studio.imageExtendUndo')" v-tip="$t('studio.imageExtendUndo')" @click.stop="stFrameUndo()">
                    <span class="model-face"><IcIcon :local="true" name="undo" :size="14" /><span class="model-name">{{ $t('studio.imageExtendUndo') }}</span></span>
                  </button>
                  <button class="icn__st-btn" type="button" :disabled="!studioExtendFrame.can.redo"
                          :aria-label="$t('studio.imageExtendRedo')" v-tip="$t('studio.imageExtendRedo')" @click.stop="stFrameRedo()">
                    <span class="model-face"><IcIcon :local="true" name="redo" :size="14" /><span class="model-name">{{ $t('studio.imageExtendRedo') }}</span></span>
                  </button>
                  <button class="icn__st-btn" type="button" :disabled="!studioExtendFrame.can.reset"
                          :aria-label="$t('studio.imageExtendReset')" v-tip="$t('studio.imageExtendReset')" @click.stop="stFrameReset()">
                    <span class="model-face"><IcIcon :local="true" name="refresh-cw" :size="14" /><span class="model-name">{{ $t('studio.imageExtendReset') }}</span></span>
                  </button>
                </span>
              </div>
              <p v-if="studioExtendFrame.verdictText" class="icn__st-fe-note"
                 :class="studioExtendFrame.verdict && studioExtendFrame.verdict.level">{{ studioExtendFrame.verdictText }}</p>
            </div>
          </template>
          <template v-else-if="stPop === 'role'">
            <div v-if="studioRolePick && studioRolePick.w && studioRolePick.h" class="pop-title">{{ studioRolePick.w }} × {{ studioRolePick.h }}</div>
            <div class="pop-title">{{ $t('studio.useAs') }}</div>
            <div class="model-list" role="listbox">
              <button v-for="role in studioRoles" :key="role" class="model-item" type="button" role="menuitemradio"
                      :aria-checked="studioRolePick && studioRolePick.role === role ? 'true' : 'false'"
                      @click.stop="pickStudioRole(role)">
                <span class="ratio-value">{{ studioRoleLabel(role) }}</span>
                <span class="model-check" style="margin-left:auto"><IcIcon :local="true" v-if="studioRolePick && studioRolePick.role === role" name="st-check" :size="16" /></span>
              </button>
            </div>
          </template>
          <template v-else-if="stPop === 'clip' && studioClipPick">
            <div class="clip-head">
              <span class="pop-title">{{ studioClipLabel }}</span>
              <span class="pop-title">{{ studioClipPick.kind === 'audio' ? clockText(studioClipPick.duration) : studioClipPick.w + ' × ' + studioClipPick.h }}</span>
            </div>
            <audio v-if="studioClipPick.kind === 'audio'" ref="trimPlayerEl" :src="studioClipPick.url" loop controls
                   :aria-label="studioClipLabel"
                   @playing="onStudioPlayerPlay" @timeupdate="onStudioPlayerTime" @seeked="onStudioPlayerSeek"></audio>
            <video v-else ref="trimPlayerEl" :src="studioClipPick.url" loop playsinline autoplay controls muted
                   :style="{ height: studioClipPlayerHeight }"
                   :aria-label="studioClipLabel"
                   @playing="onStudioPlayerPlay" @timeupdate="onStudioPlayerTime" @seeked="onStudioPlayerSeek"></video>
            <div class="trim" :title="studioTrimTitle"
                 @pointerdown.stop="onStudioTrimDown" @pointermove.stop="onStudioTrimMove"
                 @pointerup.stop="onStudioTrimUp" @pointercancel.stop="onStudioTrimCancel"
                 @keydown.stop="onStudioTrimKey">
              <div class="trim-rail">
                <canvas ref="trimFilmEl" class="trim-film" aria-hidden="true"></canvas>
                <div class="trim-off" :style="studioTrimOffStyle('start')"></div>
                <div class="trim-off after" :style="studioTrimOffStyle('end')"></div>
                <div class="trim-keep" :style="studioTrimKeepStyle"></div>
                <i class="trim-play" :style="studioTrimPlayStyle"></i>
                <span class="trim-grip from" data-edge="start" role="slider" tabindex="0"
                      :aria-label="$t('studio.trimStart')" v-bind="studioTrimAria.start" :style="studioTrimGripStyle('start')"></span>
                <span class="trim-grip to" data-edge="end" role="slider" tabindex="0"
                      :aria-label="$t('studio.trimEnd')" v-bind="studioTrimAria.end" :style="studioTrimGripStyle('end')"></span>
              </div>
            </div>
            <p class="trim-note">
              <span><b>{{ studioTrimNote.length }} s</b> {{ $t('studio.trimSelected') }}</span>
              <span>{{ studioTrimNote.range }}</span>
            </p>
            <label v-if="studioClipPick.kind === 'video' && studioClipPick.heard" class="ds-check-label icn__st-trim-sound-label">
              <input type="checkbox" class="ds-checkbox" data-track="reference-sound"
                     :checked="studioClipPick.sound !== false" @change="setStudioClipSound($event.target.checked)" />
              <span>{{ $t('studio.useSound') }}</span>
            </label>
          </template>
        </div>
          </div>
          <div class="icn__st-run" @pointerdown.stop @mousedown.stop @dblclick.stop>
            <button v-if="studioRunning" class="icn__st-cancel" type="button" v-tip="$t('core.cancelJob')" @click.stop="studioCancel()">{{ $t('api.cancel') }}</button>
            <button class="go" type="button" :disabled="studioRunning || !!studioRunIssue" @click.stop="studioRun()">{{ $t('studio.generate') }}</button>
          </div>
          </div>
          <p v-if="studioRunStatus || stUndo != null || stPendingEnhanced || studioRunning" class="status" :class="{ 'is-bad': !!studioRunIssue || stStatusBad || data.status === 'error' }">
            <span>{{ studioRunStatus }}</span>
            <button v-if="stUndo != null" class="icn__st-link" type="button" @click.stop="undoStudioEnhance()">{{ $t('studio.undo') }}</button>
            <button v-if="stPendingEnhanced" class="icn__st-link" type="button" @click.stop="applyPendingEnhanced()">{{ $t('studio.usePrompt') }}</button>
          </p>
        </template>
        <template v-else>
        <div class="icn__gp-bar">
          <div class="icn__bar2-row icn__bar2-setrow">
          <div class="icn__gpa-setwrap">
            <button class="icn__gpa-set" :class="{ 'is-open': setOpen, 'is-disabled': noWorkflow }"
                    type="button" :disabled="noWorkflow"
                    v-tip="noWorkflow ? $t('prompt.noWorkflowsCategory')
                      : (apiBarFields.length
                      ? $t('core.apiParamsCount', { n: visibleBarFields.length })
                      : $t('core.apiParamsNoParametersExposed'))"
                    @click.stop="toggleSet($event)">
              <IcIcon name="settings" :size="14" />
              <span v-if="apiBarFields.length && !setOpen" class="icn__gpa-setdot"></span>
            </button>
            <div v-if="setOpen" class="icn__st-pop icn__gpa-pop" :style="popStyle"
                 @pointerdown.stop @mousedown.stop @dblclick.stop>
              <div class="pop-title icn__gpa-pophead">
                <span class="icn__gpa-popt">{{$t('core.apiParams')}}</span>
                <span v-if="apiBarFields.length" class="icn__gpa-popcnt">{{ visibleBarFields.length }}</span>
              </div>
              <div v-if="!apiBarFields.length" class="model-none icn__gpa-popempty">
                {{ $t('core.noApiParametersExposedSelect') }}
              </div>
              <!-- Nodes 2.0 WidgetGrid: the class string is WidgetGrid.vue verbatim
                   (12px slot | minmax(80px,min-content) label | minmax(125px,1fr)
                   control, 4px row gap, 12px right gutter), so every control gets
                   its width from the shared column instead of a hand-set px. -->
              <div v-else
                   class="icn__gpa-body lg-node-widgets grid grid-cols-[min-content_minmax(80px,min-content)_minmax(125px,1fr)] gap-y-1 bg-node pt-4 pr-3 pb-3 text-xs text-node-foreground rounded-b-xl">
                <div v-for="f in visibleBarFields" :key="fieldId(f)"
                     :data-widget-name="fieldId(f)"
                     class="group col-span-full grid grid-cols-subgrid items-stretch">
                  <div class="z-10 flex items-stretch w-3"></div>
                  <!-- WidgetLayoutField -->
                  <div class="col-span-2 grid min-w-0 grid-cols-subgrid justify-between gap-2">
                    <div class="content-center-safe truncate" v-tip="fieldLabelText(f.label, fieldId(f))">{{ fieldLabelText(f.label, fieldId(f)) }}</div>
                    <div class="relative min-w-0 flex-1">
                      <div class="min-w-0 cursor-default rounded-lg transition-all"
                           :class="f.type !== 'switch' && 'focus-within:ring focus-within:ring-ring'"
                           @pointerdown.stop @pointermove.stop @pointerup.stop>

                        <!-- ScrubableNumberInput (WidgetInputNumberInput.vue) -->
                        <div v-if="f.type === 'number' || f.type === 'slider' || f.type === 'random'"
                             class="relative flex w-full items-stretch overflow-hidden rounded-lg bg-secondary text-xs text-foreground h-7.5 hover:bg-accent">
                          <span class="pointer-events-none absolute inset-0 overflow-clip rounded-lg">
                            <span class="block size-full bg-primary/15" :style="{ width: fieldFill(f) + '%' }"></span>
                          </span>
                          <button type="button" v-tip="$t('core.decrease')" :disabled="!canFieldDec(f)"
                                  class="relative flex shrink-0 cursor-pointer items-center justify-center border-none h-full w-6 rounded-none bg-transparent p-0 text-muted-foreground hover:bg-accent disabled:pointer-events-none disabled:opacity-30"
                                  @click.stop="bumpField(f, -1)">
                            <IcIcon name="minus" class="size-4" />
                          </button>
                          <div class="relative my-0.25 min-w-[4ch] flex-1 py-1.5">
                            <input class="absolute inset-0 truncate border-0 bg-transparent p-1 text-left text-xs focus:outline-0"
                                   :value="fieldText(f)" inputmode="decimal"
                                   autocomplete="off" autocorrect="off" spellcheck="false"
                                   @blur="commitFieldNum(f, $event)"
                                   @keydown.enter.prevent="commitFieldNum(f, $event)"
                                   @keydown.up.prevent="stepField(f, 1)"
                                   @keydown.down.prevent="stepField(f, -1)"
                                   @keydown.page-up.prevent="stepField(f, 10)"
                                   @keydown.page-down.prevent="stepField(f, -10)"
                                   @pointerdown.stop @mousedown.stop @dblclick.stop />
                            <div class="absolute inset-0 z-10 cursor-ew-resize touch-pan-y"
                                 :class="editingField === fieldId(f) && 'pointer-events-none hidden'"
                                 @pointerdown.stop="scrubStart(f, $event)"
                                 @pointermove.stop="scrubMove($event)"
                                 @pointerup.stop="scrubEnd(f, $event)"
                                 @pointercancel="scrubCancel"
                                 @dblclick.stop></div>
                          </div>
                          <!-- ValueControlButton (WidgetWithControl slot) -->
                          <button v-if="isRandomField(f)" type="button" v-tip="modeTitle(f)"
                                  data-vc-badge="1"
                                  class="mr-1 flex h-4.5 w-8 shrink-0 cursor-pointer items-center justify-center self-center rounded-full border-none"
                                  :class="fieldMode(f) === 'fixed'
                                    ? 'bg-transparent text-muted-foreground hover:bg-accent'
                                    : 'bg-primary/30 text-primary hover:bg-primary/27'"
                                  @click.stop="openModes(f, $event)">
                            <IcIcon v-if="fieldMode(f) === 'fixed'" name="pencil-off" class="size-3" />
                            <IcIcon v-else-if="fieldMode(f) === 'randomize'" name="shuffle" class="size-3" />
                            <span v-else class="text-xs font-normal">{{ fieldMode(f) === 'increment' ? '+1' : '-1' }}</span>
                          </button>
                          <button type="button" v-tip="$t('controls.increase')" :disabled="!canFieldInc(f)"
                                  class="relative flex shrink-0 cursor-pointer items-center justify-center border-none h-full w-6 rounded-none bg-transparent p-0 text-muted-foreground hover:bg-accent disabled:pointer-events-none disabled:opacity-30"
                                  @click.stop="bumpField(f, 1)">
                            <IcIcon name="plus" class="size-4" />
                          </button>
                        </div>

                        <!-- WidgetSelectDefault (combobox trigger) -->
                        <div v-else-if="f.type === 'select'"
                             class="flex w-full min-w-0 items-center overflow-hidden rounded-lg bg-secondary text-foreground h-7.5 hover:bg-accent">
                          <button type="button" role="combobox"
                                  class="flex min-w-0 flex-1 cursor-pointer items-center overflow-hidden border-none bg-transparent p-0 outline-none"
                                  v-tip="fieldLabelText(f.label, '') + ' ' + $t('field.currentValue', { value: fieldValue(f) })"
                                  @click.stop="toggleSel('f:' + fieldId(f), $event)">
                            <span class="min-w-[4ch] flex-1 truncate pr-1 pl-2 text-left text-xs">{{ fieldValue(f) }}</span>
                          </button>
                          <button type="button" tabindex="-1"
                                  class="flex h-full w-6 shrink-0 cursor-pointer items-center justify-center border-none bg-transparent outline-none"
                                  @click.stop="toggleSel('f:' + fieldId(f), $event)">
                            <IcIcon name="chevron-down" class="size-4 text-muted-foreground" />
                          </button>
                        </div>

                        <!-- Switch (WidgetToggleSwitch.vue, no on/off labels) -->
                        <div v-else-if="f.type === 'switch'"
                             class="-m-1 ml-auto flex w-fit items-center gap-2 rounded-full p-1">
                          <button type="button" :data-state="fieldValue(f) ? 'checked' : 'unchecked'"
                                  class="group inline-flex h-6 w-10 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full border-0 bg-transparent p-0 outline-none transition-shadow focus-visible:ring-1 focus-visible:ring-ring"
                                  v-tip="fieldLabelText(f.label, $t('field.toggle')) + $t('core.punctColon') + (fieldValue(f) ? $t('core.on') : $t('core.off'))"
                                  @click.stop="setFieldValue(f, !fieldValue(f))">
                            <span class="pointer-events-none inline-flex h-5 w-9 items-center rounded-full border border-transparent bg-border px-0.5 transition-colors group-data-[state=checked]:bg-primary">
                              <span :data-state="fieldValue(f) ? 'checked' : 'unchecked'"
                                    class="pointer-events-none block size-4 rounded-full bg-background shadow-sm transition-transform data-[state=checked]:translate-x-3.5 data-[state=unchecked]:translate-x-0"></span>
                            </span>
                          </button>
                        </div>

                        <!-- WidgetInputText -->
                        <label v-else class="relative flex w-full min-w-0 items-center">
                          <input class="flex w-full min-w-0 appearance-none rounded-lg border-none bg-secondary px-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                 :value="fieldValue(f)" spellcheck="false" autocomplete="off"
                                 v-tip="fieldLabelText(f.label, '')"
                                 @change="setFieldValue(f, $event.target.value)"
                                 @pointerdown.stop @mousedown.stop @dblclick.stop />
                        </label>

                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <!-- NodeFooter.vue Case 4, host utility classes. The band is a
                   plain 32px row (h-8 + py-0) with the label centred: upstream
                   uses h-11 with -mt-5 so only its bottom 24px shows under the
                   node body, but this card has no body to hide behind, so the
                   hidden part is dropped and the visible band is made 32px to
                   match the parameter rows above. Band colour (bg-node-header),
                   radius (rounded-b-xl) and type (text-xs font-normal) stay
                   host-native. -->
              <div v-if="advancedCount"
                   class="icn__gpa-more box-border flex w-full">
                <button type="button"
                        class="pointer-events-auto relative inline-flex box-border h-8 w-full cursor-pointer touch-manipulation appearance-none items-center justify-center gap-2 rounded-none rounded-b-xl border-none bg-node-header py-0 font-inter text-xs font-normal whitespace-nowrap text-node-foreground transition-colors hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0"
                        v-tip="(data.showAdvanced ? $t('core.hideAdvancedInputs') : $t('core.showAdvancedInputs')) + $t('core.punctParenOpen') + advancedCount + ' ' + $t('core.items') + $t('core.punctParenClose')"
                        @click.stop="toggleAdvanced">
                  <div class="flex size-full items-center justify-center gap-2">
                    <span class="truncate">{{ data.showAdvanced ? $t('core.hideAdvancedInputs') : $t('core.showAdvancedInputs') }}</span>
                    <IcIcon :name="data.showAdvanced ? 'chevron-up' : 'settings-2'" :size="16" class="shrink-0" />
                  </div>
                </button>
              </div>
              <!-- WidgetSelectDefault's listbox: a popover OF this card, so it
                   lives here instead of on the node root. The generator panel
                   inverse-scales as a whole, making card CSS px 1:1 with screen
                   px — no per-menu --ic-iz and no zoom re-anchoring needed. -->
              <div v-if="selField" class="icn__st-pop icn__gpa-fsel" :style="selStyle"
                   @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
                <div class="icn__sel-search">
                  <IcIcon name="search" :size="14" />
                  <input :ref="setSelSearchEl" v-model="selQuery" type="text"
                         class="icn__sel-searchinput" :placeholder="$t('core.searchOptions')" spellcheck="false"
                         @keydown.stop @pointerdown.stop @mousedown.stop />
                </div>
                <div class="max-h-56 overflow-y-auto p-1 text-xs">
                  <button v-for="opt in filteredSelOptions" :key="opt" type="button"
                          class="flex h-8 w-full cursor-pointer items-center justify-between gap-3 rounded-sm border-0 bg-transparent p-2 text-left outline-none select-none hover:bg-secondary"
                          :class="fieldValue(selField) === opt && 'bg-primary/20 hover:bg-primary/20'"
                          @click.stop="pickSel('f:' + fieldId(selField), opt)">
                    <span class="truncate">{{ opt }}</span>
                    <IcIcon v-if="fieldValue(selField) === opt" name="check" class="size-3.5 shrink-0" />
                  </button>
                  <div v-if="!filteredSelOptions.length" class="p-2 text-xs text-muted-foreground">{{ $t('core.noMatchingOption') }}</div>
                </div>
              </div>
              <!-- ValueControlPopover (ComfyUI): what happens to a 随机数 each
                   run. Like the field list it is a popover OF this card now. -->
              <div v-if="modeOpen" class="icn__st-pop icn__gpa-modes" :style="modeStyle"
                   @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
                <div class="w-full space-y-2 p-2">
                  <div class="px-1 pb-0.5 text-xs/tight text-muted-foreground">{{ $t('core.autoUpdateValue') }}
                    <span class="font-medium text-foreground">{{ $t('core.after') }}</span> {{ $t('core.runningWorkflow') }}</div>
                  <div class="flex flex-col gap-0.5">
                    <div v-for="opt in CONTROL_MODES" :key="opt.mode"
                         class="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1.5 text-left">
                      <button type="button"
                              class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left text-wrap"
                              @click.stop="pickMode(opt.mode)">
                        <span class="flex size-6 shrink-0 items-center justify-center rounded-md border border-solid border-border/50 bg-secondary">
                          <IcIcon v-if="opt.icon" :name="opt.icon" :size="14" class="text-foreground" />
                          <span v-else class="text-xs font-normal text-foreground">{{ opt.text }}</span>
                        </span>
                        <span class="flex min-w-0 flex-1 flex-col text-xs/tight font-normal">
                          <span class="text-foreground">{{ opt.title }}</span>
                          <span class="text-muted-foreground">{{ opt.desc }}</span>
                        </span>
                      </button>
                      <button type="button"
                              class="inline-flex size-3.5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-solid bg-transparent outline-none"
                              :class="modeField && fieldMode(modeField) === opt.mode ? 'border-primary' : 'border-border'"
                              @click.stop="pickMode(opt.mode)">
                        <span v-if="modeField && fieldMode(modeField) === opt.mode"
                              class="block size-1.5 rounded-full bg-primary"></span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div v-if="!noWorkflow" class="icn__bar2-params nodrag nopan" v-tip="$t('core.clickEditParameters')" @click.stop="openSetFromBar">
            <template v-for="(f, i) in plainParams" :key="fieldId(f) + '_' + i">
              <span v-if="i" class="icn__bar2-dot">·</span>
              <span class="icn__bar2-param inline-flex flex-col items-start min-w-0 whitespace-nowrap"><span class="inline-flex items-center gap-1"><b class="text-xs font-medium leading-tight text-muted-foreground">{{ paramLabel(f) }}</b><span v-if="isRandomField(f)" class="icn__bar2-mode flex h-4 w-7 shrink-0 items-center justify-center rounded-full border-none" :class="fieldMode(f) === 'fixed' ? 'bg-transparent text-muted-foreground' : 'bg-primary/30 text-primary'" v-tip="modeTitle(f)"><IcIcon v-if="fieldMode(f) === 'fixed'" name="pencil-off" class="size-3" /><IcIcon v-else-if="fieldMode(f) === 'randomize'" name="shuffle" class="size-3" /><span v-else class="text-xs font-normal">{{ fieldMode(f) === 'increment' ? '+1' : '-1' }}</span></span></span><span class="text-xs leading-snug text-foreground" v-if="paramText(f)">{{ paramText(f) }}</span></span>
            </template>
            <span v-if="!plainParams.length" class="icn__bar2-empty">{{ $t('core.noBasicParametersExposedApi') }}</span>
          </div>
          </div>
          <div class="icn__bar2-row icn__bar2-runrow">
          <div class="icn__selwrap">
            <div v-if="noWorkflow" class="icn__sel icn__sel--empty" v-tip="$t('prompt.noWorkflowsCategory')">
              <span class="icn__sel-t">{{$t('prompt.noWorkflowsCategory')}}</span>
            </div>
            <template v-else>
              <button class="icn__sel" :class="{ 'is-open': selOpen === 'wf' }" type="button"
                      v-tip="$t('core.apiWorkflow') + wfLabel" @click.stop="toggleSel('wf', $event)">
                <span class="icn__sel-t">{{ wfLabel }}</span>
                <IcIcon class="icn__sel-caret" name="chevron-down" :size="14" />
              </button>
              <div v-if="selOpen === 'wf'" class="icn__st-pop icn__selmenu icn__selmenu--search" :style="wfMenuStyle"
                   @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
                <div class="icn__sel-search">
                  <IcIcon name="search" :size="14" />
                  <input :ref="setSelSearchEl" v-model="selQuery" type="text"
                         class="icn__sel-searchinput" :placeholder="$t('core.searchWorkflows')" spellcheck="false"
                         @keydown.stop @pointerdown.stop @mousedown.stop />
                </div>
                <button v-for="w in filteredWfOptions" :key="w.id" type="button" class="icn__selitem"
                        :class="{ 'is-on': wfValue === w.id }" @click.stop="pickSel('wf', w.id)">
                  <span class="icn__selitem-t">{{ w.name || w.id }}</span>
                  <IcIcon v-if="wfValue === w.id" class="icn__selitem-check" name="check" :size="14" />
                </button>
                <div v-if="!filteredWfOptions.length" class="icn__selitem icn__selitem--hint">{{ $t('core.noMatchingWorkflow') }}</div>
              </div>
            </template>
          </div>
          <div class="icn__gp-run">
            <button v-if="data.status === 'running'" class="icn__gp-cancel" type="button"
                    v-tip="$t('core.cancelJob')" @click.stop="cancelGen">{{$t('api.cancel')}}</button>
            <button class="icn__gp-send" type="button"
                    v-tip="noWorkflow ? $t('prompt.noWorkflowsCategory') : (data.status === 'running' ? (isWaiting ? $t('core.waiting') : $t('core.running')) : $t('core.runGeneration'))"
                    :disabled="data.status === 'running' || noWorkflow" @click.stop="run">{{ data.status === 'running' ? (isWaiting ? $t('core.waiting') : $t('core.running')) : $t('core.run') }}</button>
          </div>
          </div>
        </div>
        </template>
      </div>

      <!-- WidgetSelectDefault's listbox lives INSIDE .icn__gpa-pop (see
           the generator bar): the panel already inverse-scales as a whole,
           so the list inherits it and needs no --ic-iz of its own. -->
      <!-- ValueControlPopover now lives inside .icn__gpa-pop (see the bar below):
           like the field list it inherits the panel's whole-panel --ic-iz. -->

      <!-- LoRA name picker: node-local popover inside .icn (scales with the
           canvas and moves with the node), anchored under the row's select or
           the Add LoRA button and flipped up near the window bottom. Search
           stays pinned above the scrollable name list like the native picker. -->
      <div v-if="isLora && loraSelIndex != null" class="icn__st-pop icn__lora-menu nodrag nopan" :style="loraSelStyle" data-lora-menu
           @pointerdown.stop @mousedown.stop @dblclick.stop @wheel.stop>
        <div class="lora-search">
          <IcIcon name="search" :size="15" />
          <input :ref="setLoraSearchEl" v-model="loraQuery" type="text" class="lora-search-input"
                 :placeholder="$t('core.searchLora')" :aria-label="$t('studio.loraSearch')"
                 spellcheck="false" @keydown.stop @keydown.escape.stop="closeLoraSel" />
        </div>
        <div class="model-list lora-options" role="listbox" :aria-label="$t('core.searchLora')">
          <button v-for="name in filteredLoraOptions" :key="name" class="model-item" type="button" role="option"
                  :class="{ 'is-on': loraSelName(loraSelIndex) === name }"
                  :aria-selected="loraSelName(loraSelIndex) === name ? 'true' : 'false'"
                  :title="name" @click.stop="pickLoraSel(name)">
            <span class="lora-name">{{ name }}</span>
            <span class="model-check"><IcIcon v-if="loraSelName(loraSelIndex) === name" name="check" :size="16" /></span>
          </button>
          <p v-if="loraMenuNote" class="model-none" role="status">{{ loraMenuNote }}</p>
        </div>
      </div>

      <div class="icn__tools">
        <button class="icn__tool" type="button" data-action="history" :aria-label="$t('history.title')"
                v-tip="$t('history.buttonTip')" @pointerdown.stop @mousedown.stop @dblclick.stop
                @click.stop="toggleHistory()"><IcIcon class="icn__tool-icon" :local="true" name="history" :size="14" /><span>{{ $t('history.button') }}</span></button>
        <!-- Generation history list: mounted on the toolbar so it follows the
             toolbar's inverse scale (1:1 screen size) and stays attached to
             the 历史 button. Rows preview on click and rerun per row. -->
        <div v-if="historyOpen" class="icn__st-pop icn__histpop nodrag nopan" role="dialog"
             :aria-label="$t('history.title')" @dblclick.stop
             @pointerdown.stop @mousedown.stop @wheel.stop>
          <div class="pop-title icn__histhead">
            <span class="icn__histtitle">{{ $t('history.title') }}</span>
            <span class="icn__histcount">{{ resultHistory.length }}</span>
          </div>
          <div v-if="!resultHistory.length" class="model-none icn__histempty">{{ $t('history.empty') }}</div>
          <div v-else class="model-list icn__histlist" role="list">
            <div v-for="item in historyList" :key="item.index" class="model-item icn__histrow"
                 :class="{ 'is-active': historyIndex === item.index || (historyIndex < 0 && item.index === resultHistory.length - 1) }"
                 role="button" tabindex="0" :aria-label="$t('history.frame', { n: item.index + 1 })"
                 @click.stop="pickHistory(item.index)"
                 @keydown.enter.stop.prevent="pickHistory(item.index)">
              <span class="icn__hist-thumb">
                <img v-if="item.entry.asset && (item.entry.asset.kind === 'image' || (item.entry.asset.url && !item.entry.asset.kind))" class="icn__history-thumb"
                     :src="item.entry.asset.url" alt="" draggable="false" />
                <span v-else class="icn__history-kind"><IcIcon :name="item.entry.asset && item.entry.asset.kind === 'video' ? 'video' : (item.entry.asset && item.entry.asset.kind === 'audio' ? 'wave' : 'text-pen')" :size="13" /></span>
              </span>
              <span class="icn__histmeta">
                <span class="icn__histmeta-top">
                  <b class="icn__histframe">{{ $t('history.frame', { n: item.index + 1 }) }}</b>
                  <span class="icn__histtime">{{ historyTime(item.entry.at) }}</span>
                </span>
                <span class="icn__histprompt">{{ historyPrompt(item.entry) || '—' }}</span>
              </span>
              <button type="button" class="icn__st-btn icn__hist-rerun"
                      :aria-label="$t('history.rerun')" v-tip="$t('history.rerunTip')"
                      @click.stop="rerunHistory(item.index)">
                <IcIcon name="rewind" :size="14" /><span>{{ $t('history.rerunShort') }}</span>
              </button>
            </div>
          </div>
        </div>
        <button v-for="action in actions" :key="action.key" class="icn__tool" type="button"
                :data-action="action.key" :class="{ 'icn__tool--danger': action.key === 'delete' }"
                v-tip="action.tip || action.label" :aria-label="action.tip || action.label"
                @pointerdown.stop @mousedown.stop @dblclick.stop @click.stop="onAction(action.key, $event)"><IcIcon v-if="action.icon" class="icn__tool-icon" :local="true" :name="action.icon" :size="14" /><span>{{ action.label }}</span></button>
      </div>

      <Handle v-if="isGen" id="in" type="target" :position="'left'" :style="{ top: handleTop(0) }" />
      <Handle v-if="isText && !data.assetOnly" id="text" type="target" :position="'left'" :style="{ top: handleTop(0) }" />
      <Handle id="out" type="source" :position="'right'" :style="{ top: handleTop(0) }" />

      <div class="icn__rz icn__rz--nw nodrag" @pointerdown="onResizeDown($event, 'nw')" :class="{ 'is-active': resizing === 'nw' }"><svg viewBox="0 0 12 12"><path d="M11 1L1 11M11 6L6 11" /></svg></div>
      <div class="icn__rz icn__rz--ne nodrag" @pointerdown="onResizeDown($event, 'ne')" :class="{ 'is-active': resizing === 'ne' }"><svg viewBox="0 0 12 12"><path d="M11 1L1 11M11 6L6 11" /></svg></div>
      <div class="icn__rz icn__rz--sw nodrag" @pointerdown="onResizeDown($event, 'sw')" :class="{ 'is-active': resizing === 'sw' }"><svg viewBox="0 0 12 12"><path d="M11 1L1 11M11 6L6 11" /></svg></div>
      <div class="icn__rz icn__rz--se nodrag" @pointerdown="onResizeDown($event, 'se')" :class="{ 'is-active': resizing === 'se' }"><svg viewBox="0 0 12 12"><path d="M11 1L1 11M11 6L6 11" /></svg></div>
    </div>
`;
